import { Request, Response } from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

const ttsBodySchema = z.object({
  text: z.string().trim().min(1, 'Text is required').max(1000, 'Text is too long'),
  language: z.enum(['bn', 'hi', 'en', 'mixed']).default('bn'),
  voiceRate: z.coerce.number().min(0.5).max(1.5).default(0.86),
});

export function mapDeepgramLanguage(raw?: string): string {
  const normalized = (raw || 'bn').trim().toLowerCase();
  if (normalized === 'bn' || normalized === 'bn-in') return 'bn';
  if (normalized === 'hi' || normalized === 'hi-in') return 'hi';
  if (normalized === 'en' || normalized === 'en-in' || normalized === 'en-us') return 'en-IN';
  if (normalized === 'mixed' || normalized === 'multi') return 'multi';
  return 'bn';
}

export function mapMurfVoiceConfig(language: 'bn' | 'hi' | 'en' | 'mixed'): {
  voiceId: string;
  multiNativeLocale: string;
} {
  switch (language) {
    case 'hi':
      return { voiceId: 'hi-IN-pranav', multiNativeLocale: 'hi-IN' };
    case 'en':
      return { voiceId: 'en-IN-aarav', multiNativeLocale: 'en-IN' };
    case 'bn':
    case 'mixed':
    default:
      return { voiceId: 'bn-IN-anisha', multiNativeLocale: 'bn-IN' };
  }
}

/**
 * GET /api/voice/status
 * Reports configured speech providers without exposing secrets.
 */
export function getVoiceStatus(_req: Request, res: Response): void {
  const deepgramConfigured = Boolean(env.DEEPGRAM_API_KEY?.trim());
  const wisprConfigured = Boolean(env.WISPR_API_KEY?.trim());
  const murfConfigured = Boolean(env.MURF_API_KEY?.trim());

  res.json({
    sttProvider: deepgramConfigured ? 'deepgram' : wisprConfigured ? 'wispr' : null,
    ttsProvider: murfConfigured ? 'murf' : 'browser',
    deepgramConfigured,
    wisprConfigured,
    murfConfigured,
  });
}

/**
 * POST /api/voice/transcribe
 * Proxies recorded microphone audio to Deepgram REST /v1/listen (Nova-3).
 */
export async function transcribeVoice(req: Request, res: Response): Promise<void> {
  const apiKey = env.DEEPGRAM_API_KEY?.trim();
  if (!apiKey) {
    res.status(503).json({
      error: 'Deepgram STT is not configured on this server (DEEPGRAM_API_KEY is unset)',
    });
    return;
  }

  const audioBuffer = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
  if (audioBuffer.length === 0) {
    res.status(400).json({ error: 'Audio payload is required' });
    return;
  }

  const dgLang = mapDeepgramLanguage(
    typeof req.query.language === 'string' ? req.query.language : undefined
  );
  const contentTypeHeader =
    typeof req.headers['content-type'] === 'string' && req.headers['content-type'].startsWith('audio/')
      ? req.headers['content-type']
      : 'audio/wav';

  const params = new URLSearchParams({
    model: 'nova-3',
    smart_format: 'true',
    language: dgLang,
  });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    const dgRes = await fetch(`https://api.deepgram.com/v1/listen?${params.toString()}`, {
      method: 'POST',
      headers: {
        Authorization: `Token ${apiKey}`,
        'Content-Type': contentTypeHeader,
      },
      body: new Uint8Array(audioBuffer),
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!dgRes.ok) {
      const errText = await dgRes.text().catch(() => '');
      logger.warn(`[DeepgramSTT] Deepgram responded with ${dgRes.status}: ${errText.slice(0, 160)}`);
      res.status(502).json({
        error: 'Deepgram speech-to-text service failed',
      });
      return;
    }

    const payload = (await dgRes.json()) as {
      results?: {
        channels?: Array<{
          detected_language?: string;
          alternatives?: Array<{ transcript?: string; confidence?: number }>;
        }>;
      };
    };

    const channel = payload.results?.channels?.[0];
    const altsRaw = channel?.alternatives ?? [];
    const primary = altsRaw[0];
    const transcript = primary?.transcript?.trim() ?? '';
    const confidence = typeof primary?.confidence === 'number' ? primary.confidence : 0;
    const alternatives = Array.from(
      new Set(altsRaw.map((a) => a.transcript?.trim() ?? '').filter(Boolean))
    );

    res.json({
      transcript,
      alternatives,
      confidence,
      language: channel?.detected_language || dgLang,
      provider: 'deepgram',
    });
  } catch (err: unknown) {
    clearTimeout(timeout);
    const message = err instanceof Error ? err.message : String(err);
    logger.warn(`[DeepgramSTT] Request exception: ${message}`);
    res.status(502).json({
      error: 'Failed to connect to Deepgram speech-to-text service',
    });
  }
}

/**
 * POST /api/voice/tts
 * Synthesizes speech audio via Murf AI /v1/speech/generate without exposing MURF_API_KEY.
 */
export async function synthesizeVoice(req: Request, res: Response): Promise<void> {
  const apiKey = env.MURF_API_KEY?.trim();
  if (!apiKey) {
    res.status(503).json({
      error: 'Murf TTS is not configured on this server (MURF_API_KEY is unset)',
    });
    return;
  }

  const parsed = ttsBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Validation failed',
      details: parsed.error.issues,
    });
    return;
  }

  const { text, language, voiceRate } = parsed.data;
  const { voiceId, multiNativeLocale } = mapMurfVoiceConfig(language);
  const murfRate = Math.max(-50, Math.min(50, Math.round((voiceRate - 1) * 100)));

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);

  try {
    const murfRes = await fetch('https://api.murf.ai/v1/speech/generate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-key': apiKey,
      },
      body: JSON.stringify({
        text,
        voiceId,
        multiNativeLocale,
        modelVersion: 'GEN2',
        format: 'MP3',
        encodeAsBase64: true,
        rate: murfRate,
      }),
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!murfRes.ok) {
      const errText = await murfRes.text().catch(() => '');
      logger.warn(`[MurfTTS] Murf responded with ${murfRes.status}: ${errText.slice(0, 160)}`);
      res.status(502).json({
        error: 'Murf TTS service rejected the request',
      });
      return;
    }

    const data = (await murfRes.json()) as {
      encodedAudio?: string;
      audioFile?: string;
    };

    if (!data.encodedAudio && !data.audioFile) {
      res.status(502).json({
        error: 'Murf TTS response did not include audio',
      });
      return;
    }

    res.json({
      audioBase64: data.encodedAudio || null,
      audioUrl: data.audioFile || null,
      mimeType: 'audio/mpeg',
      provider: 'murf',
    });
  } catch (err: unknown) {
    clearTimeout(timeout);
    const message = err instanceof Error ? err.message : String(err);
    logger.warn(`[MurfTTS] Request exception: ${message}`);
    res.status(502).json({
      error: 'Failed to connect to Murf TTS service',
    });
  }
}

/**
 * GET /api/voice/token
 * Requests a short-lived client access token from Wispr Flow for the frontend (legacy optional engine).
 */
export async function getVoiceToken(req: Request, res: Response): Promise<void> {
  if (!env.WISPR_API_KEY) {
    res.status(503).json({
      error: 'Wispr Flow is not configured on this server (WISPR_API_KEY is unset)',
    });
    return;
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);

    const wisprRes = await fetch(
      'https://platform-api.wisprflow.ai/api/v1/dash/generate_access_token',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${env.WISPR_API_KEY.trim()}`,
        },
        body: JSON.stringify({
          client_id: 'demo_user_kolkata',
          duration_secs: 3600,
        }),
        signal: controller.signal,
      }
    );
    clearTimeout(timeout);

    if (!wisprRes.ok) {
      const errText = await wisprRes.text().catch(() => '');
      logger.warn(`[WisprToken] Wispr API responded with status ${wisprRes.status}: ${errText.slice(0, 100)}`);
      res.status(502).json({
        error: 'Failed to acquire access token from Wispr Flow service',
      });
      return;
    }

    const data = (await wisprRes.json()) as { access_token?: string; expires_in?: number };
    if (!data.access_token) {
      res.status(502).json({
        error: 'Wispr Flow response did not include access_token',
      });
      return;
    }

    res.json({
      token: data.access_token,
      expiresIn: data.expires_in ?? 3600,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    logger.warn(`[WisprToken] Exception generating client token: ${message}`);
    res.status(502).json({
      error: 'Failed to connect to Wispr Flow authentication service',
    });
  }
}
