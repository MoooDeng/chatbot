import { HttpError } from './HttpError.js';

export function toGeminiHttpError(error, phase = 'request') {
  const message = error?.message ?? '';
  const status = Number(error?.status ?? extractStatus(message));

  if (status === 401 || includesAny(message, ['API_KEY_INVALID', 'API key not valid'])) {
    return new HttpError(
      401,
      'Gemini API key ไม่ถูกต้อง กรุณาสร้างหรือคัดลอก API key ใหม่จาก Google AI Studio แล้วใส่ใน backend/.env',
      { code: 'GEMINI_API_KEY_INVALID' }
    );
  }

  if (status === 429 || includesAny(message, ['RESOURCE_EXHAUSTED', 'Quota exceeded'])) {
    const retryAfterSeconds = extractRetrySeconds(message);
    const waitText = retryAfterSeconds
      ? ` กรุณารอประมาณ ${retryAfterSeconds} วินาทีแล้วลองใหม่ค่ะ`
      : ' กรุณารอสักครู่แล้วลองใหม่ หรือตรวจสอบหน้า Rate Limit ใน Google AI Studio ค่ะ';

    return new HttpError(
      429,
      `Gemini Free Tier ใช้งานครบโควตาชั่วคราวแล้ว${waitText}`,
      {
        code: 'GEMINI_RATE_LIMITED',
        retryAfterSeconds
      }
    );
  }

  if (status >= 400 && status < 500) {
    return new HttpError(
      502,
      `Gemini ปฏิเสธคำขอในขั้นตอน ${phase} กรุณาตรวจสอบ model และการตั้งค่า API ค่ะ`,
      { code: 'GEMINI_REQUEST_REJECTED' }
    );
  }

  return null;
}

function extractStatus(message) {
  const match = message.match(/"code"\s*:\s*(\d{3})/);
  return match ? Number(match[1]) : 0;
}

function extractRetrySeconds(message) {
  const retryMatch = message.match(/retry(?:Delay| in)[^0-9]*(\d+(?:\.\d+)?)\s*s/i);
  if (!retryMatch) return null;
  return Math.max(1, Math.ceil(Number(retryMatch[1])));
}

function includesAny(value, candidates) {
  return candidates.some((candidate) => value.includes(candidate));
}
