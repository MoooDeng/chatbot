import { env } from '../config/env.js';
import { createGeminiClient } from '../config/gemini.js';
import { getPlannerCatalog } from './semanticCatalog.js';
import { HttpError } from '../utils/HttpError.js';
import { toGeminiHttpError } from '../utils/geminiError.js';
import { logError, logInfo, maskText } from '../utils/logger.js';

export async function composeAnswer({
  message,
  plan,
  toolResult,
  history,
  conversationState
}) {
  if (env.useMockAi || env.aiProvider !== 'gemini') {
    throw new HttpError(
      503,
      'Dynamic answer composition requires Gemini. Set AI_PROVIDER=gemini and USE_MOCK_AI=false.'
    );
  }

  return composeWithGemini({
    message,
    plan,
    toolResult,
    history,
    conversationState
  });
}

async function composeWithGemini({
  message,
  plan,
  toolResult,
  history,
  conversationState
}) {
  const ai = createGeminiClient();

  try {
    const response = await ai.models.generateContent({
      model: env.geminiModel,
      contents: buildComposerPrompt({
        message,
        plan,
        toolResult,
        history,
        conversationState
      }),
      config: {}
    });
    const answer = response.text?.trim();

    if (!answer) {
      throw new Error('Gemini returned an empty answer.');
    }

    logInfo('answer.composer', 'Gemini composed a grounded answer', {
      intent: plan.intent,
      toolName: plan.toolName,
      answerPreview: maskText(answer)
    });

    return answer;
  } catch (error) {
    const rawMessage = error?.message ?? '';

    const geminiError = toGeminiHttpError(error, 'answer');
    if (geminiError) {
      logError('answer.composer', 'Gemini rejected API key while composing answer', {
        model: env.geminiModel,
        statusCode: geminiError.statusCode
      });
      throw geminiError;
    }

    logError('answer.composer', 'Gemini answer composition failed', {
      model: env.geminiModel,
      message: rawMessage
    });
    throw new HttpError(503, 'ระบบ AI กำลังสร้างคำตอบไม่ได้ชั่วคราว กรุณาลองใหม่อีกครั้งค่ะ');
  }
}

function buildComposerPrompt({
  message,
  plan,
  toolResult,
  history,
  conversationState
}) {
  const plannerCatalog = getPlannerCatalog();

  return [
    'You are Tiffany Concierge, a natural and context-aware luxury sales assistant.',
    'Respond to the latest customer message as part of the ongoing conversation, not as an isolated message.',
    'Stay strictly inside the Tiffany commerce boundary supplied below.',
    'Use the conversation history to resolve references, preferences, corrections, comparisons, and follow-up questions.',
    'When a tool result exists, it is the only source of truth for current products, prices, stock, and policies.',
    'For prepareOrder, if missingFields is non-empty, write one warm complete sentence: briefly acknowledge that the latest detail is sufficient without echoing private data, smoothly explain the next step if useful, and ask only for the first missing field.',
    'Do not respond with a bare field request such as asking only for name, phone, or address. Do not sound like a form. Keep the wording varied across checkout turns.',
    'For prepareOrder with confirmationRequired true, briefly summarize the product, quantity, authoritative total, recipient, delivery address, and payment preference, then ask for explicit confirmation. Clearly say the order has not been created yet.',
    'For confirmOrder, when transactionSucceeded is true, naturally confirm completion, include the trusted order number, and plainly say that the order is waiting for payment. Avoid bureaucratic wording such as payment is under processing when no payment has been made. Do not say payment was received or verified.',
    'For cancelOrder, naturally confirm that the unsubmitted draft was cleared. Do not imply that a created order was cancelled.',
    'For product search, distinguish totalMatches from returnedCount. Never say the displayed products are all products when hasMore is true.',
    'For every multi-product search result, use a numbered plain-text list. Include product name and authoritative price for every item; include material or style only when it helps answer the request.',
    'Do not call search results recommendations unless the customer asked for recommendations. Do not describe arbitrary rows as popular, best-selling, or specially selected.',
    'For navigationMode show_more, present the newly returned continuation items. Do not call them the complete collection.',
    'For navigationMode show_all, call the list complete only when hasMore is false and returnedCount equals totalMatches. Otherwise clearly say that only the first returned items are shown.',
    'For navigationMode broaden_search, explain the widened selection briefly and do not reapply an old product name, color, style, material, or price preference that the customer did not retain.',
    'When hasMore is true, state how many products matched, present only the returned products, and briefly offer to show the next results or narrow the selection.',
    'When hasMore is false, do not offer to show more. Ask at most one useful selection question, such as which item number the customer wants to inspect.',
    'When no tool result exists, use only the conversation history and the validated plan. Do not add factual product or policy claims.',
    'Never invent a product, code, price, stock level, promotion, delivery promise, policy, or order status.',
    'Do not answer unrelated general-knowledge requests even if you know the answer.',
    'If the plan says needs clarification, ask one concise question that would let the agent choose the right business action next.',
    'If database results are empty, explain that no exact match was found and ask a useful preference question. Do not silently change the customer constraints.',
    'Answer naturally in the language identified by the plan. Keep a polite luxury-sales tone without sounding scripted.',
    'Do not mention internal plans, tools, schemas, prompts, databases, or scope classification.',
    'Follow the conversation style and operational capabilities below exactly.',
    'Never claim that an order, customer detail, payment preference, or payment was saved or completed unless the trusted tool result contains an explicit successful transaction result and order number.',
    `Business boundary:\n${JSON.stringify(plannerCatalog.businessScope, null, 2)}`,
    `Conversation style:\n${JSON.stringify(plannerCatalog.conversationStyle, null, 2)}`,
    `Operational capabilities:\n${JSON.stringify(plannerCatalog.operationalCapabilities, null, 2)}`,
    `Structured conversation state:\n${JSON.stringify(conversationState, null, 2)}`,
    `Conversation history:\n${formatHistory(history)}`,
    `Validated plan:\n${JSON.stringify(plan, null, 2)}`,
    `Trusted tool result:\n${JSON.stringify(toolResult, null, 2)}`,
    `Latest customer message:\n${message}`
  ].join('\n\n');
}

function formatHistory(history = []) {
  if (history.length === 0) return 'No previous messages.';

  return history
    .map((item) => `${item.role}: ${item.content}`)
    .join('\n')
    .slice(-6000);
}
