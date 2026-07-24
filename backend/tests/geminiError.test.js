import test from 'node:test';
import assert from 'node:assert/strict';
import { toGeminiHttpError } from '../src/utils/geminiError.js';

test('maps Gemini quota errors to HTTP 429 with retry metadata', () => {
  const error = new Error(JSON.stringify({
    error: {
      code: 429,
      status: 'RESOURCE_EXHAUSTED',
      message: 'Quota exceeded. Please retry in 51.2s.'
    }
  }));

  const mapped = toGeminiHttpError(error, 'planning');

  assert.equal(mapped.statusCode, 429);
  assert.equal(mapped.code, 'GEMINI_RATE_LIMITED');
  assert.equal(mapped.retryAfterSeconds, 52);
});

test('maps invalid API keys without exposing provider payloads', () => {
  const mapped = toGeminiHttpError(
    new Error('API_KEY_INVALID: API key not valid'),
    'planning'
  );

  assert.equal(mapped.statusCode, 401);
  assert.equal(mapped.code, 'GEMINI_API_KEY_INVALID');
  assert.doesNotMatch(mapped.message, /API_KEY_INVALID/);
});
