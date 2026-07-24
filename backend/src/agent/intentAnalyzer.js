import { env } from '../config/env.js';
import { createGeminiClient } from '../config/gemini.js';
import { getPlannerCatalog } from './semanticCatalog.js';
import { validateAgentPlan } from './planValidator.js';
import { HttpError } from '../utils/HttpError.js';
import { toGeminiHttpError } from '../utils/geminiError.js';
import { logError, logInfo, maskText } from '../utils/logger.js';

export async function analyzeIntent({
  message,
  history,
  semanticContext,
  conversationState
}) {
  if (env.useMockAi || env.aiProvider !== 'gemini') {
    throw new HttpError(
      503,
      'Dynamic agent planning requires Gemini. Set AI_PROVIDER=gemini and USE_MOCK_AI=false.'
    );
  }

  return analyzeIntentWithGemini({
    message,
    history,
    semanticContext,
    conversationState
  });
}

async function analyzeIntentWithGemini({
  message,
  history,
  semanticContext,
  conversationState
}) {
  const ai = createGeminiClient();

  try {
    const response = await ai.models.generateContent({
      model: env.geminiModel,
      contents: buildPlannerPrompt({
        message,
        history,
        semanticContext,
        conversationState
      }),
      config: {
        responseMimeType: 'application/json'
      }
    });

    const plan = validateAgentPlan(parseJson(response.text));

    logInfo('intent.analyzer', 'Gemini created a validated agent plan', {
      scope: plan.scope,
      confidence: plan.confidence,
      intent: plan.intent,
      toolName: plan.toolName,
      args: summarizeArgs(plan.arguments),
      messagePreview: maskText(message)
    });

    return plan;
  } catch (error) {
    if (error instanceof HttpError) throw error;

    const rawMessage = error?.message ?? '';
    const geminiError = toGeminiHttpError(error, 'planning');
    if (geminiError) {
      logError('intent.analyzer', 'Gemini rejected API key while planning', {
        model: env.geminiModel,
        statusCode: geminiError.statusCode
      });
      throw geminiError;
    }

    logError('intent.analyzer', 'Gemini agent planning failed', {
      model: env.geminiModel,
      message: rawMessage
    });
    throw new HttpError(503, 'ระบบ AI กำลังวิเคราะห์คำขอไม่ได้ชั่วคราว กรุณาลองใหม่อีกครั้งค่ะ');
  }
}

function buildPlannerPrompt({
  message,
  history,
  semanticContext,
  conversationState
}) {
  const catalog = getPlannerCatalog(semanticContext);

  return [
    'You are the planning brain of a Tiffany commerce agent.',
    'Do not answer the customer and do not write SQL.',
    'Understand the latest message in the context of the full conversation, including references such as this one, the first item, cheaper, another style, or that list.',
    'Decide the customer goal freely from meaning and context. Do not classify by literal keyword rules.',
    'The catalog below is the complete business boundary and the complete set of actions available to you.',
    'Follow conversationStyle for every directAnswer and operationalCapabilities for every action claim.',
    'Choose fresh database access only when current business data is needed. Reuse conversation context when it is sufficient.',
    'Structured conversation state is authoritative for references to the latest result list, selected product, active filters, and pagination.',
    'Structured conversation state is also authoritative for the active order draft. Treat a name, phone number, email, address, payment choice, correction, confirmation, or cancellation as in-scope when it continues that checkout.',
    'For purchase intent, use prepareOrder. Include only checkout values actually supplied by the customer and let the backend merge them with the existing draft.',
    'Use prepareOrder again whenever the customer supplies or changes an order-draft field. It is valid to call prepareOrder with no arguments when the customer wants to buy but has not selected a product.',
    'When orderDraft.confirmationRequired is true, use confirmOrder only if the latest customer message explicitly accepts that summarized draft. Do not treat an earlier product choice or payment choice as final order confirmation.',
    'Use cancelOrder only when the customer explicitly cancels the current unsubmitted order.',
    'Never call confirmOrder to record payment. Payment verification is not available.',
    'Every searchProducts plan must include navigationMode.',
    'Use navigationMode show_more only for requests meaning next, more, continue, or the remaining items. Copy the exact lastSearch filters, use lastSearch.nextOffset, and keep the same page size.',
    'Use navigationMode show_all when the customer asks to see all, the whole list, or everything. Preserve the current collection constraints, set offset 0, and set limit 10. If totalMatches can exceed 10, explain through the result that only the first 10 can be displayed.',
    'Use navigationMode broaden_search when the customer asks for other designs, other prices, more variety, alternatives, or a wider selection. Keep the core product category and constraints the customer explicitly repeats, but remove stale keyword, product-specific color, style, material, and price constraints unless the latest message clearly retains them. Start at offset 0.',
    'Use navigationMode new_search for a genuinely new request. Do not carry old filters unless the latest message or conversation clearly retains them.',
    'The phrases show more and show all are not equivalent. Never use lastSearch.nextOffset for show_all.',
    'When broadening from one selected product, search the product category rather than reusing that product name or code as keyword.',
    'If the latest message appears mistyped, incomplete, or has multiple plausible meanings that would change the search, use needs_clarification and ask one short context-aware question. Do not guess a color, style, product, or price constraint.',
    'Correct an obvious typo silently only when its intended meaning is unambiguous from the active conversation.',
    'Never invent a tool, field, enum value, product code, policy, price, or stock quantity.',
    'Do not force a tool call when the request needs a natural clarification question.',
    'For an unrelated request, use scope out_of_scope and toolName none.',
    'A customer asking whether Tiffany sells or carries a product type is always a Tiffany catalog question, even when that product type is unusual or absent from runtimeTaxonomy. Keep it in_scope and use searchProducts.',
    'When the requested product type does not match a runtime category, put the customer term in keyword instead of inventing a category.',
    'Runtime taxonomy contains the canonical database-language values. Translate customer attribute concepts into canonical search values before creating arguments.',
    'For category, material, color, style, occasion, and recipient requests, use the corresponding structured argument rather than keyword.',
    'For a broad material family represented by several runtime taxonomy values, use materials with every relevant canonical value. Do not arbitrarily choose one variant the customer did not specify.',
    'Use material only when the customer clearly requests one specific material variant. Do not copy a non-canonical translated word into keyword.',
    'For an ambiguous in-domain request that cannot be resolved from history, use scope needs_clarification and toolName none.',
    'For an in-domain request, use scope in_scope and select the single best tool.',
    'Whenever toolName is none, write the complete customer-facing response in directAnswer. This avoids a second model request.',
    'For out_of_scope, create a context-aware boundary response instead of repeating a generic refusal.',
    'If it is harmless casual or personal small talk, acknowledge it warmly in one short sentence without pretending to have human experiences, then naturally redirect to Tiffany products or services.',
    'If it asks for facts, instructions, recommendations, opinions, or work outside Tiffany commerce, politely decline that specific request without providing the requested content, then offer the most relevant Tiffany help.',
    'Match the customer language, tone, and conversation context. Keep the response to one or two concise sentences and do not list the entire scope unless the customer asks what you can do.',
    'When a data tool is selected, directAnswer must be null because the final answer must wait for trusted tool data.',
    'Never say an order, customer detail, payment method, or payment was saved, confirmed, prepared, or completed unless an allowed backend tool exists and its trusted result confirms that exact action.',
    'Return JSON only with exactly these top-level properties:',
    '{"scope":"in_scope|out_of_scope|needs_clarification","confidence":0.0,"intent":"short semantic goal","toolName":"allowed tool name","arguments":{},"directAnswer":"customer response or null","language":"th|en"}',
    `Business catalog:\n${JSON.stringify(catalog, null, 2)}`,
    `Structured conversation state:\n${JSON.stringify(conversationState, null, 2)}`,
    `Conversation history:\n${formatHistory(history)}`,
    `Latest customer message:\n${message}`
  ].join('\n\n');
}

function parseJson(value) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new HttpError(502, 'AI planner returned an empty response.');
  }

  const text = value.trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '');

  try {
    return JSON.parse(text);
  } catch {
    throw new HttpError(502, 'AI planner returned malformed JSON.');
  }
}

function formatHistory(history = []) {
  if (history.length === 0) return 'No previous messages.';

  return history
    .map((item) => `${item.role}: ${item.content}`)
    .join('\n')
    .slice(-6000);
}

function summarizeArgs(args) {
  const sensitiveFields = new Set([
    'customerName',
    'customerPhone',
    'customerEmail',
    'deliveryAddress'
  ]);

  return Object.fromEntries(
    Object.entries(args ?? {}).map(([key, value]) => [
      key,
      sensitiveFields.has(key)
        ? '[REDACTED]'
        : Array.isArray(value)
          ? value.slice(0, 5)
          : value
    ])
  );
}
