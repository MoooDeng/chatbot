const histories = new Map();
const MAX_HISTORY_MESSAGES = 10;

export function getConversationHistory(threadId) {
  return histories.get(threadId) ?? [];
}

export function hasConversationHistory(threadId) {
  return histories.has(threadId);
}

export function setConversationHistory(threadId, messages) {
  histories.set(threadId, normalizeHistory(messages));
}

export function clearConversationHistory(threadId) {
  histories.delete(threadId);
}

export function appendConversationTurn(threadId, userMessage, assistantAnswer) {
  const history = histories.get(threadId) ?? [];
  const nextHistory = normalizeHistory([
    ...history,
    { role: 'user', content: userMessage },
    { role: 'assistant', content: assistantAnswer }
  ]);

  histories.set(threadId, nextHistory);
}

function normalizeHistory(messages) {
  return (messages ?? [])
    .filter((item) => ['user', 'assistant'].includes(item.role) && typeof item.content === 'string')
    .map((item) => ({
      role: item.role,
      content: item.content
    }))
    .slice(-MAX_HISTORY_MESSAGES);
}
