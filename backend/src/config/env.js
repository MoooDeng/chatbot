import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = path.resolve(currentDir, '../..');

dotenv.config({ path: path.join(backendRoot, '.env'), override: true });
dotenv.config({ override: true });

function required(name) {
  const value = process.env[name];

  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  return value;
}

function booleanEnv(name, fallback = false) {
  const value = process.env[name];

  if (value === undefined) {
    return fallback;
  }

  return value.toLowerCase() === 'true';
}

const useMockAi = booleanEnv('USE_MOCK_AI', false);
const aiProvider = process.env.AI_PROVIDER ?? 'openai';
const usesOpenAi = !useMockAi && aiProvider === 'openai';
const usesGemini = !useMockAi && aiProvider === 'gemini';

export const env = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: Number(process.env.PORT ?? 5000),
  clientOrigin: process.env.CLIENT_ORIGIN ?? 'http://localhost:5173',
  useMockAi,
  aiProvider,
  openAiApiKey: usesOpenAi ? required('OPENAI_API_KEY') : process.env.OPENAI_API_KEY,
  openAiAssistantId: usesOpenAi ? required('OPENAI_ASSISTANT_ID') : process.env.OPENAI_ASSISTANT_ID,
  geminiApiKey: usesGemini ? required('GEMINI_API_KEY') : process.env.GEMINI_API_KEY,
  geminiModel: process.env.GEMINI_MODEL ?? 'gemini-3.5-flash-lite',
  sql: {
    server: required('SQL_SERVER'),
    port: Number(process.env.SQL_PORT ?? 1433),
    database: process.env.SQL_DATABASE ?? 'TiffanyDB',
    user: required('SQL_USER'),
    password: required('SQL_PASSWORD'),
    options: {
      encrypt: booleanEnv('SQL_ENCRYPT', false),
      trustServerCertificate: booleanEnv('SQL_TRUST_SERVER_CERTIFICATE', true)
    }
  }
};
