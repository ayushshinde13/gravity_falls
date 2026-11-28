import { env } from '../../config/env.js';
import { logger } from '../../utils/logger.js';
import { SYSTEM_PROMPT } from './prompt.js';
import { LlmUnderstandOutput, LlmUnderstandOutputSchema } from './schema.js';
import { keywordFallback } from './keywordFallback.js';

interface UnderstandOptions {
  transcript: string;
  language?: 'bn' | 'hi' | 'en';
  userHome?: string;
  userConsumerId?: string;
}

export async function understandUtterance(options: UnderstandOptions): Promise<LlmUnderstandOutput> {
  const { transcript, language = 'bn', userHome, userConsumerId } = options;
  const context = { userHome, userConsumerId };

  if (env.LLM_PROVIDER === 'mock') {
    const res = keywordFallback(transcript, language, context);
    return { ...res, decisionSource: 'keywordFallback' };
  }

  // If real provider is configured (e.g. Gemini / OpenAI / Anthropics):
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4000); // 4 second timeout

    let rawOutput = '';

    if (env.LLM_PROVIDER === 'groq' || env.LLM_PROVIDER === 'openai') {
      const endpoint =
        env.LLM_PROVIDER === 'groq'
          ? 'https://api.groq.com/openai/v1/chat/completions'
          : 'https://api.openai.com/v1/chat/completions';

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${env.LLM_API_KEY.trim()}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: env.LLM_MODEL,
          messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            {
              role: 'user',
              content: `User Utterance: "${transcript}"\nUser Home: "${userHome || 'Gariahat, Kolkata'}"\nUser CESC ID: "${userConsumerId || 'CESC-700019'}"`,
            },
          ],
          response_format: { type: 'json_object' },
          temperature: 0.1,
        }),
      });
      clearTimeout(timeout);
      if (!res.ok) {
        const errBody = await res.text().catch(() => '');
        throw new Error(`LLM HTTP ${res.status}: ${errBody.slice(0, 100)}`);
      }
      const data = (await res.json()) as any;
      rawOutput = data?.choices?.[0]?.message?.content || '';
    } else if (env.LLM_PROVIDER === 'gemini') {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${env.LLM_MODEL}:generateContent?key=${env.LLM_API_KEY}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [{ text: `${SYSTEM_PROMPT}\n\nUser Utterance: "${transcript}"\nUser Home: "${userHome || 'Gariahat, Kolkata'}"\nUser CESC ID: "${userConsumerId || 'CESC-700019'}"` }],
            },
          ],
          generationConfig: { responseMimeType: 'application/json' },
        }),
      });
      clearTimeout(timeout);
      if (!res.ok) throw new Error(`LLM HTTP ${res.status}`);
      const data = (await res.json()) as any;
      rawOutput = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    } else {
      // Generic fallback
      clearTimeout(timeout);
      const res = keywordFallback(transcript, language, context);
      return { ...res, decisionSource: 'keywordFallback' };
    }

    const parsedJson = JSON.parse(rawOutput.replace(/```json|```/g, '').trim());
    const validated = LlmUnderstandOutputSchema.parse(parsedJson);
    return { ...validated, decisionSource: 'llm' };
  } catch (err) {
    logger.warn('LLM call failed or timed out, using keywordFallback:', err);
    const res = keywordFallback(transcript, language, context);
    return { ...res, decisionSource: 'keywordFallback' };
  }
}
