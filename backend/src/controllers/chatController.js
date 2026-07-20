import { chatWithAssistant } from '../services/openAiAssistantService.js';
import { assertNonEmptyString } from '../utils/validators.js';
import { logError, logInfo, maskText } from '../utils/logger.js';

export async function sendMessage(req, res, next) {
  try {
    const { message, threadId } = req.body;

    assertNonEmptyString(message, 'message');
    logInfo('chat.controller', 'incoming chat request', {
      threadId: threadId ?? null,
      messagePreview: maskText(message)
    });

    const result = await chatWithAssistant({
      message,
      threadId
    });

    logInfo('chat.controller', 'chat response ready', {
      threadId: result.threadId,
      answerPreview: maskText(result.answer)
    });

    res.status(200).json(result);
  } catch (error) {
    logError('chat.controller', 'chat request failed', {
      statusCode: error.statusCode ?? 500,
      message: error.message
    });
    next(error);
  }
}
