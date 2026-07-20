import { GoogleGenAI } from '@google/genai';
import { env } from './env.js';

export function createGeminiClient() {
  return new GoogleGenAI({
    apiKey: env.geminiApiKey
  });
}
