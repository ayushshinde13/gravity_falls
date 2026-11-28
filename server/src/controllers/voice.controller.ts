import { Request, Response } from 'express';
import { env } from '../config/env.js';

/**
 * GET /api/voice/token
 * Requests a short-lived client access token from Wispr Flow for the frontend.
 * Never exposes the WISPR_API_KEY to the client or in response payload.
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
      console.warn(`[WisprToken] Wispr API responded with status ${wisprRes.status}: ${errText.slice(0, 100)}`);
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
    console.warn(`[WisprToken] Exception generating client token: ${message}`);
    res.status(502).json({
      error: 'Failed to connect to Wispr Flow authentication service',
    });
  }
}
