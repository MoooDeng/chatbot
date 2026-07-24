import crypto from 'node:crypto';
import {
  appendConversationTurn,
  getConversationHistory,
  hasConversationHistory,
  setConversationHistory
} from './agentMemory.js';
import {
  getConversationState,
  hasConversationState,
  reduceConversationState,
  setConversationState
} from './conversationState.js';
import { composeAnswer } from './answerComposer.js';
import { analyzeIntent } from './intentAnalyzer.js';
import { getSemanticContext } from './semanticContext.js';
import {
  appendChatTurn,
  loadConversationState as loadConversationStateFromDb,
  loadRecentChatHistory
} from '../models/chatModel.js';
import { executeTool } from '../tools/toolExecutor.js';
import { logError, logInfo } from '../utils/logger.js';

export async function chatWithAgent({ message, threadId }) {
  const activeThreadId = threadId ?? `agent_${crypto.randomUUID()}`;
  const { history, conversationState } = await getHydratedContext(
    activeThreadId,
    Boolean(threadId)
  );
  const semanticContext = await getSemanticContext();
  const plan = await analyzeIntent({
    message,
    history,
    semanticContext,
    conversationState
  });

  if (!plan.inScope) {
    const answer = plan.directAnswer ?? buildOutOfScopeReply(plan.language);
    const nextState = reduceConversationState(conversationState, {
      plan,
      toolResult: null
    });

    setConversationState(activeThreadId, nextState);
    appendConversationTurn(activeThreadId, message, answer);
    await persistChatTurnSafely(activeThreadId, message, answer, nextState);

    logInfo('agent.orchestrator', 'agent blocked out-of-scope message after intent analysis', {
      threadId: activeThreadId,
      intent: plan.intent,
      confidence: plan.confidence
    });

    return {
      threadId: activeThreadId,
      answer
    };
  }

  const toolResult = plan.toolName === 'none'
    ? null
    : await executeTool(plan, {
        threadId: activeThreadId,
        conversationState
      });
  const nextState = reduceConversationState(conversationState, {
    plan,
    toolResult
  });
  const answer = plan.toolName === 'none' && plan.directAnswer
    ? plan.directAnswer
    : await composeAnswer({
        message,
        plan,
        toolResult,
        history,
        conversationState: nextState
      });

  setConversationState(activeThreadId, nextState);
  appendConversationTurn(activeThreadId, message, answer);
  await persistChatTurnSafely(activeThreadId, message, answer, nextState);

  logInfo('agent.orchestrator', 'agent response completed', {
    threadId: activeThreadId,
    intent: plan.intent,
    confidence: plan.confidence,
    toolName: plan.toolName,
    usedToolResult: Boolean(toolResult),
    usedDirectAnswer: Boolean(plan.directAnswer),
    rememberedProducts: nextState.lastProductCodes.length,
    selectedProductCode: nextState.selectedProductCode
  });

  return {
    threadId: activeThreadId,
    answer
  };
}

async function getHydratedContext(threadId, shouldRestoreFromDb) {
  if (!shouldRestoreFromDb) {
    return {
      history: getConversationHistory(threadId),
      conversationState: getConversationState(threadId)
    };
  }

  try {
    const [dbHistory, dbState] = await Promise.all([
      hasConversationHistory(threadId)
        ? Promise.resolve(null)
        : loadRecentChatHistory(threadId, 10),
      hasConversationState(threadId)
        ? Promise.resolve(null)
        : loadConversationStateFromDb(threadId)
    ]);

    if (dbHistory?.length > 0) {
      setConversationHistory(threadId, dbHistory);

      logInfo('agent.orchestrator', 'agent memory restored from SQL Server', {
        threadId,
        messages: dbHistory.length
      });
    }

    if (dbState) {
      setConversationState(threadId, dbState);

      logInfo('agent.orchestrator', 'structured conversation state restored from SQL Server', {
        threadId,
        rememberedProducts: getConversationState(threadId).lastProductCodes.length
      });
    }
  } catch (error) {
    logError('agent.orchestrator', 'failed to restore agent context from SQL Server', {
      threadId,
      message: error?.message ?? 'unknown error'
    });
  }

  return {
    history: getConversationHistory(threadId),
    conversationState: getConversationState(threadId)
  };
}

async function persistChatTurnSafely(
  threadId,
  userMessage,
  assistantMessage,
  conversationState
) {
  try {
    await appendChatTurn({
      threadId,
      userMessage,
      assistantMessage,
      conversationState
    });
  } catch (error) {
    logError('agent.orchestrator', 'failed to persist chat turn', {
      threadId,
      message: error?.message ?? 'unknown error'
    });
  }
}

function buildOutOfScopeReply(language) {
  return language === 'en'
    ? 'I can help only with Tiffany product information, recommendations, service details, and order support. Please ask me about Tiffany products, pricing, delivery, warranty, payment, or ordering.'
    : 'ขออภัยค่ะ ฉันช่วยตอบได้เฉพาะข้อมูลสินค้า Tiffany การแนะนำสินค้า ราคา รายละเอียดบริการ การจัดส่ง การรับประกัน การชำระเงิน และการสั่งซื้อเท่านั้นค่ะ';
}
