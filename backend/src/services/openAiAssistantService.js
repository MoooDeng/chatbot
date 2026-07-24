import { env } from '../config/env.js';
import { chatWithAgent } from '../agent/agentOrchestrator.js';
import { chatWithMockAssistant } from './mockAssistantService.js';
import { HttpError } from '../utils/HttpError.js';
import { getOutOfScopeReply } from '../utils/scopeGuard.js';
import { logInfo, logWarn } from '../utils/logger.js';

const RUN_POLL_INTERVAL_MS = 1000;
const RUN_TIMEOUT_MS = 45000;

export async function chatWithAssistant({ message, threadId }) {
  logInfo('assistant.router', 'routing chat request', {
    provider: env.useMockAi ? 'mock' : env.aiProvider,
    useMockAi: env.useMockAi,
    hasThreadId: Boolean(threadId)
  });

  const outOfScopeReply = getOutOfScopeReply(message);

  if (outOfScopeReply) {
    logWarn('assistant.router', 'blocked out-of-scope message', {
      threadId: threadId ?? null
    });

    return {
      threadId: threadId ?? `guarded_${Date.now()}`,
      answer: outOfScopeReply
    };
  }

  if (env.useMockAi) {
    return chatWithMockAssistant({ message, threadId });
  }

  if (env.aiProvider === 'gemini') {
    return chatWithAgent({ message, threadId });
  }

  const activeThreadId = threadId ?? (await createThreadId());
  const openai = await getOpenAiClient();

  await openai.beta.threads.messages.create(activeThreadId, {
    role: 'user',
    content: message
  });

  const run = await openai.beta.threads.runs.create(activeThreadId, {
    assistant_id: env.openAiAssistantId
  });

  const completedRun = await waitForRunCompletion(openai, activeThreadId, run.id);

  if (completedRun.status !== 'completed') {
    throw new HttpError(502, `Assistant run ended with status: ${completedRun.status}`);
  }

  const answer = await getLatestAssistantText(activeThreadId);

  return {
    threadId: activeThreadId,
    answer
  };
}

async function getOpenAiClient() {
  const { openai } = await import('../config/openai.js');
  return openai;
}

async function createThreadId() {
  const openai = await getOpenAiClient();
  const thread = await openai.beta.threads.create();
  return thread.id;
}

async function waitForRunCompletion(openai, threadId, runId) {
  const startedAt = Date.now();

  while (Date.now() - startedAt < RUN_TIMEOUT_MS) {
    const run = await openai.beta.threads.runs.retrieve(threadId, runId);

    if (['completed', 'failed', 'cancelled', 'expired', 'requires_action'].includes(run.status)) {
      return run;
    }

    await delay(RUN_POLL_INTERVAL_MS);
  }

  throw new HttpError(504, 'Assistant run timed out');
}

async function getLatestAssistantText(threadId) {
  const openai = await getOpenAiClient();
  const messages = await openai.beta.threads.messages.list(threadId, {
    order: 'desc',
    limit: 10
  });

  const assistantMessage = messages.data.find((item) => item.role === 'assistant');
  const textBlock = assistantMessage?.content?.find((content) => content.type === 'text');

  return textBlock?.text?.value ?? 'ขออภัยค่ะ ระบบยังไม่สามารถสร้างคำตอบได้ในขณะนี้';
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/*
  วิธีตั้งค่า System Instruction สำหรับ OpenAI Assistant:
  1. สร้าง Assistant ใน OpenAI Platform แล้วเปิด Tool: File Search
  2. อัปโหลดไฟล์ความรู้ของ Tiffany เช่น catalog, policy, FAQ, warranty, promotion
  3. ตั้งค่า Instruction ประมาณนี้:

     "You are Tiffany's enterprise sales assistant. Answer only from the uploaded
     Tiffany knowledge files via file_search. If the knowledge files do not contain
     the answer, say that the information is not available and offer to connect the
     customer to a human sales representative. Do not invent prices, policies,
     product availability, promotions, or warranty details."

  4. นำ Assistant ID มาใส่ใน OPENAI_ASSISTANT_ID ของไฟล์ .env
*/
