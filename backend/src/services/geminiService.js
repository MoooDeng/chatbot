import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { createGeminiClient } from '../config/gemini.js';
import { getActiveProducts } from '../models/productModel.js';
import { HttpError } from '../utils/HttpError.js';
import { logError, logInfo, maskText } from '../utils/logger.js';

const histories = new Map();
const MAX_HISTORY_MESSAGES = 10;

export async function chatWithGemini({ message, threadId }) {
  const startedAt = Date.now();
  const activeThreadId = threadId ?? `gemini_${crypto.randomUUID()}`;
  const history = histories.get(activeThreadId) ?? [];
  const products = await getActiveProducts();
  const ai = createGeminiClient();

  logInfo('gemini.service', 'calling Gemini API', {
    model: env.geminiModel,
    threadId: activeThreadId,
    historyMessages: history.length,
    productCount: products.length,
    messagePreview: maskText(message)
  });

  const response = await generateGeminiContent({
    ai,
    message,
    history,
    products
  });

  const answer = response.text ?? getFallbackAnswer(message);
  const nextHistory = [
    ...history,
    { role: 'user', content: message },
    { role: 'assistant', content: answer }
  ].slice(-MAX_HISTORY_MESSAGES);

  histories.set(activeThreadId, nextHistory);
  logInfo('gemini.service', 'Gemini response received', {
    threadId: activeThreadId,
    answerPreview: maskText(answer),
    durationMs: Date.now() - startedAt
  });

  return {
    threadId: activeThreadId,
    answer
  };
}

async function generateGeminiContent({ ai, message, history, products }) {
  try {
    return await ai.models.generateContent({
      model: env.geminiModel,
      contents: buildPrompt({ message, history, products })
    });
  } catch (error) {
    const rawMessage = error?.message ?? '';

    if (rawMessage.includes('API_KEY_INVALID') || rawMessage.includes('API key not valid')) {
      logError('gemini.service', 'Gemini rejected API key', {
        model: env.geminiModel
      });
      throw new HttpError(401, 'Gemini API key ไม่ถูกต้อง กรุณาสร้างหรือคัดลอก API key ใหม่จาก Google AI Studio แล้วใส่ใน backend/.env');
    }

    logError('gemini.service', 'Gemini request failed', {
      model: env.geminiModel,
      message: rawMessage
    });

    throw error;
  }
}

function buildPrompt({ message, history, products }) {
  return [
    buildSystemInstruction(),
    buildProductContext(products),
    buildConversationContext(history),
    `Customer message:\n${message}`
  ].join('\n\n');
}

function buildSystemInstruction() {
  return [
    'You are Tiffany Concierge, a luxury/minimal sales chatbot prototype.',
    'Strict scope: answer only Tiffany product, recommendation, service, delivery, warranty, return, payment, and ordering questions.',
    'If the customer asks anything outside this scope, refuse politely and redirect them back to Tiffany products or order support.',
    'Use only the product and policy context provided in this prompt. Do not invent prices, stock, promotions, warranty, returns, or delivery details.',
    'If the customer writes in Thai, answer in Thai using polite wording with "ค่ะ". If the customer writes in English, answer in English.',
    'When recommending, consider occasion, recipient, style, and budget.',
    'When the customer wants to buy, summarize product name, product code, price, and ask for name, phone number, and delivery address.'
  ].join('\n');
}

function buildProductContext(products) {
  const productLines = products.map((product) =>
    [
      `- Code: ${product.code}`,
      `Name: ${product.name}`,
      `Thai name: ${product.localName || '-'}`,
      `Model: ${product.model || '-'}`,
      `Material: ${product.material || '-'}`,
      `Color: ${product.color || '-'}`,
      `Price THB: ${product.price}`
    ].join(' | ')
  );

  return [
    'Product context from AdaTiffany.dbo.TCNMTfyPdt:',
    productLines.length > 0 ? productLines.join('\n') : '- No active products found.',
    '',
    'Mock policy context:',
    '- Bangkok delivery: 1-2 business days.',
    '- Other provinces delivery: 2-5 business days.',
    '- Payment: bank transfer, credit card, QR payment.',
    '- Warranty: 1 year for manufacturing defects.',
    '- Return: within 7 days if unused and in original packaging. Customized or engraved items are not returnable.'
  ].join('\n');
}

function buildConversationContext(history) {
  if (history.length === 0) {
    return 'Conversation so far: none.';
  }

  return [
    'Conversation so far:',
    ...history.map((item) => `${item.role}: ${item.content}`)
  ].join('\n');
}

function getFallbackAnswer(message) {
  const isEnglish = /[A-Za-z]/.test(message) && !/[\u0E00-\u0E7F]/.test(message);

  return isEnglish
    ? 'Sorry, I could not generate an answer right now. Please ask about Tiffany products, service details, or ordering.'
    : 'ขออภัยค่ะ ระบบยังไม่สามารถสร้างคำตอบได้ในขณะนี้ กรุณาถามเกี่ยวกับสินค้า Tiffany รายละเอียดบริการ หรือการสั่งซื้อนะคะ';
}
