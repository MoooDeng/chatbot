import type { ChatResponse } from './chatTypes';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:5000';

type SendChatMessageParams = {
  message: string;
  threadId: string | null;
};

type ApiErrorPayload = {
  message?: string;
};

export async function sendChatMessage({
  message,
  threadId
}: SendChatMessageParams): Promise<ChatResponse> {
  const startedAt = performance.now();

  console.groupCollapsed('[chatService] POST /api/chat');
  console.log('request', {
    apiBaseUrl: API_BASE_URL,
    threadId,
    messagePreview: message.length > 40 ? `${message.slice(0, 40)}...` : message
  });

  let response: Response;

  try {
    response = await fetch(`${API_BASE_URL}/api/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ message, threadId })
    });
  } catch (error) {
    console.error('network error', {
      durationMs: Math.round(performance.now() - startedAt),
      error
    });
    console.groupEnd();
    throw error;
  }

  const payload = (await response.json().catch(() => ({}))) as ChatResponse & ApiErrorPayload;
  console.log('response', {
    status: response.status,
    ok: response.ok,
    durationMs: Math.round(performance.now() - startedAt),
    threadId: payload.threadId,
    answerPreview: payload.answer ? `${payload.answer.slice(0, 60)}${payload.answer.length > 60 ? '...' : ''}` : undefined,
    errorMessage: payload.message
  });
  console.groupEnd();

  if (!response.ok) {
    throw new Error(payload.message ?? 'ไม่สามารถส่งข้อความได้');
  }

  return payload;
}
