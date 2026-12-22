import { GoogleGenAI } from '@google/genai';
import { env } from '../config/env.js';

let cachedClient = null;
let cachedKey = null;

function getClient() {
  if (!env.geminiApiKey) {
    return null;
  }
  if (!cachedClient || cachedKey !== env.geminiApiKey) {
    cachedClient = new GoogleGenAI({ apiKey: env.geminiApiKey });
    cachedKey = env.geminiApiKey;
  }
  return cachedClient;
}

export function isGeminiConfigured() {
  return Boolean(env.geminiApiKey && env.geminiApiKey.trim().length > 0);
}

export async function generateGeminiText({
  systemInstruction,
  prompt,
  timeoutMs = 8000,
  temperature = 0.4,
  responseMimeType = 'text/plain',
}) {
  const client = getClient();
  if (!client) {
    const err = new Error('GEMINI_API_KEY is not configured');
    err.code = 'GEMINI_NOT_CONFIGURED';
    throw err;
  }

  const requestPromise = client.models.generateContent({
    model: env.geminiModel,
    contents: prompt,
    config: {
      systemInstruction,
      temperature,
      responseMimeType,
    },
  });

  const timeoutPromise = new Promise((_, reject) => {
    const timer = setTimeout(() => {
      clearTimeout(timer);
      const err = new Error(`Gemini request timed out after ${timeoutMs}ms`);
      err.code = 'GEMINI_TIMEOUT';
      reject(err);
    }, timeoutMs);
  });

  const response = await Promise.race([requestPromise, timeoutPromise]);
  const text = response?.text?.trim();
  if (!text) {
    throw new Error('Gemini returned empty response');
  }
  return text;
}
