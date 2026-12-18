import { env } from '../../config/env.js';
import { logger } from '../../utils/logger.js';
import { SYSTEM_PROMPT } from './prompt.js';
import { LlmUnderstandOutput, LlmUnderstandOutputSchema } from './schema.js';
import {
  FallbackContact,
  FallbackFavourite,
  MultiTurnContext,
  askCabOrTaskQuestion,
  buildCabProviderQuotes,
  formatCabProviderQuestion,
  hasExplicitPickupCue,
  isExplicitNo,
  isExplicitYes,
  keywordFallback,
  resolveCabProviderFare,
} from './keywordFallback.js';

export interface UnderstandOptions {
  transcript: string;
  language?: 'hi' | 'en';
  userHome?: string;
  userConsumerId?: string;
  contacts?: FallbackContact[];
  favourites?: FallbackFavourite[];
  multiTurn?: MultiTurnContext;
}

function buildUserContextPrompt(options: UnderstandOptions): string {
  const parts = [
    `User Utterance: "${options.transcript}"`,
    `User Home: "${options.userHome || 'Green Park, New Delhi'}"`,
    `User Consumer ID: "${options.userConsumerId || 'EB-700019'}"`,
  ];

  if (options.contacts && options.contacts.length > 0) {
    parts.push(
      `Saved Contacts: ${JSON.stringify(
        options.contacts.map((c) => ({
          name: c.name,
          relation: c.relation,
          aliases: c.aliases,
        }))
      )}`
    );
  }

  if (options.favourites && options.favourites.length > 0) {
    parts.push(
      `Saved Favourites: ${JSON.stringify(
        options.favourites.map((f) => ({
          label: f.label,
          price: f.price,
          aliases: f.aliases,
        }))
      )}`
    );
  }

  if (options.multiTurn?.existingTask) {
    parts.push(
      `Multi-Turn State: ${JSON.stringify({
        existingTask: options.multiTurn.existingTask,
        existingSlots: options.multiTurn.existingSlots || {},
        missingField: options.multiTurn.missingField ?? null,
        inConfirmationPhase: Boolean(options.multiTurn.inConfirmationPhase),
      })}`
    );
  }

  return parts.join('\n');
}

export async function understandUtterance(options: UnderstandOptions): Promise<LlmUnderstandOutput> {
  const {
    transcript,
    language = 'en',
    userHome,
    userConsumerId,
    contacts,
    favourites,
    multiTurn,
  } = options;
  const context = { userHome, userConsumerId, contacts, favourites, multiTurn };

  if (env.LLM_PROVIDER === 'mock') {
    const res = keywordFallback(transcript, language, context);
    return { ...res, decisionSource: 'keywordFallback' };
  }

  // If real provider is configured (e.g. Gemini / OpenAI / Groq):
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4000); // 4 second timeout
    const userPrompt = buildUserContextPrompt(options);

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
          model: env.LLM_MODEL.trim(),
          messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            { role: 'user', content: userPrompt },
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
      const model = encodeURIComponent(env.LLM_MODEL.trim());
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': env.LLM_API_KEY.trim(),
        },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [{ text: `${SYSTEM_PROMPT}\n\n${userPrompt}` }],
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
      clearTimeout(timeout);
      const res = keywordFallback(transcript, language, context);
      return { ...res, decisionSource: 'keywordFallback' };
    }

    const parsedJson = JSON.parse(rawOutput.replace(/```json|```/g, '').trim());
    const validated = LlmUnderstandOutputSchema.parse(parsedJson);

    const explicitYesOnly = isExplicitYes(transcript) && !isExplicitNo(transcript);
    const explicitNo = isExplicitNo(transcript);

    // Post-LLM safety guard: during confirmation phase, unclear speech must NOT silently drop to unknown or auto-confirm,
    // and mixed yes+no or explicit-no utterances must NEVER auto-confirm.
    if (
      multiTurn?.inConfirmationPhase &&
      multiTurn.existingTask &&
      !explicitYesOnly &&
      ((!explicitNo && validated.task === 'unknown') ||
        (validated.task !== 'unknown' && !validated.needsConfirmation))
    ) {
      const isUnknownTask = validated.task === 'unknown';
      return {
        language: validated.language,
        task: isUnknownTask ? multiTurn.existingTask : validated.task,
        slots: isUnknownTask ? multiTurn.existingSlots || {} : validated.slots,
        missingField: null,
        replyText:
          validated.replyText ||
          "I didn't catch that. Please say yes to confirm or no to cancel.",
        needsConfirmation: true,
        decisionSource: 'llm',
      };
    }

    // Post-LLM guard for book_cab: require pickup before drop when user has not provided pickup yet
    if (validated.task === 'book_cab' && !multiTurn?.inConfirmationPhase) {
      const nextSlots: Record<string, unknown> = { ...(validated.slots || {}) };
      const existingPickup =
        typeof multiTurn?.existingSlots?.pickup === 'string' && multiTurn.existingSlots.pickup.trim()
          ? multiTurn.existingSlots.pickup
          : undefined;
      const shouldRejectAssumedPickup =
        !existingPickup &&
        multiTurn?.missingField !== 'pickup' &&
        !hasExplicitPickupCue(transcript, userHome);

      if (shouldRejectAssumedPickup && nextSlots.pickup) {
        delete nextSlots.pickup;
      }

      if (!nextSlots.pickup) {
        return {
          ...validated,
          slots: nextSlots,
          missingField: 'pickup',
          replyText: askCabOrTaskQuestion('pickup', validated.language),
          needsConfirmation: false,
          decisionSource: 'llm',
        };
      }

      if (!nextSlots.drop) {
        return {
          ...validated,
          slots: nextSlots,
          missingField: 'drop',
          replyText: askCabOrTaskQuestion('drop', validated.language),
          needsConfirmation: false,
          decisionSource: 'llm',
        };
      }

      if (typeof nextSlots.ac !== 'boolean') {
        return {
          ...validated,
          slots: nextSlots,
          missingField: 'ac',
          replyText: askCabOrTaskQuestion('ac', validated.language),
          needsConfirmation: false,
          decisionSource: 'llm',
        };
      }

      if (!nextSlots.provider) {
        const providerOptions = buildCabProviderQuotes(
          typeof nextSlots.drop === 'string' ? nextSlots.drop : undefined,
          nextSlots.ac
        );
        const enrichedSlots = {
          ...nextSlots,
          providerOptions,
          fareEstimate:
            typeof nextSlots.fareEstimate === 'number'
              ? nextSlots.fareEstimate
              : providerOptions[0]?.fare ?? 180,
        };
        return {
          ...validated,
          slots: enrichedSlots,
          missingField: 'provider',
          replyText: formatCabProviderQuestion(enrichedSlots, validated.language, userHome),
          needsConfirmation: false,
          decisionSource: 'llm',
        };
      }

      nextSlots.fareEstimate = resolveCabProviderFare(
        String(nextSlots.provider),
        typeof nextSlots.drop === 'string' ? nextSlots.drop : undefined,
        nextSlots.ac
      );
    }

    return { ...validated, decisionSource: 'llm' };
  } catch (err) {
    logger.warn('LLM call failed or timed out, using keywordFallback:', err);
    const res = keywordFallback(transcript, language, context);
    return { ...res, decisionSource: 'keywordFallback' };
  }
}
