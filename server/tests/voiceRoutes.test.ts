import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import app from '../src/app.js';
import { env } from '../src/config/env.js';

let server: http.Server;
let baseUrl = '';

async function requestVoice(
  path: string,
  init?: RequestInit
): Promise<{ status: number; json: any }> {
  const res = await fetch(`${baseUrl}${path}`, init);
  const text = await res.text();
  return { status: res.status, json: text ? JSON.parse(text) : null };
}

describe('Voice Routes (Deepgram STT & Murf TTS)', () => {
  before(async () => {
    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address() as { port: number };
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('GET /api/voice/status reports provider configuration without exposing keys', async () => {
    const origDg = env.DEEPGRAM_API_KEY;
    const origMurf = env.MURF_API_KEY;
    (env as any).DEEPGRAM_API_KEY = 'dg-secret-key';
    (env as any).MURF_API_KEY = 'murf-secret-key';

    try {
      const res = await requestVoice('/api/voice/status');
      assert.equal(res.status, 200);
      assert.equal(res.json.sttProvider, 'deepgram');
      assert.equal(res.json.ttsProvider, 'murf');
      assert.equal(res.json.deepgramConfigured, true);
      assert.equal(res.json.murfConfigured, true);
      const serialized = JSON.stringify(res.json);
      assert.ok(!serialized.includes('dg-secret-key'));
      assert.ok(!serialized.includes('murf-secret-key'));
    } finally {
      (env as any).DEEPGRAM_API_KEY = origDg;
      (env as any).MURF_API_KEY = origMurf;
    }
  });

  it('POST /api/voice/transcribe forwards audio to Deepgram Nova-3 using Authorization Token header', async () => {
    const origFetch = globalThis.fetch;
    const origDg = env.DEEPGRAM_API_KEY;
    (env as any).DEEPGRAM_API_KEY = 'dg-test-key';

    let capturedUrl = '';
    let capturedAuth = '';

    (globalThis as any).fetch = async (url: string | URL, init?: RequestInit) => {
      const urlStr = String(url);
      if (urlStr.startsWith('https://api.deepgram.com/v1/listen')) {
        capturedUrl = urlStr;
        capturedAuth = String((init?.headers as Record<string, string>)?.Authorization || '');
        return new Response(
          JSON.stringify({
            results: {
              channels: [
                {
                  detected_language: 'hi',
                  alternatives: [{ transcript: 'Railway station jana hai', confidence: 0.94 }],
                },
              ],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return origFetch(url as any, init);
    };

    try {
      const wavSample = Buffer.alloc(64, 1);
      const res = await requestVoice('/api/voice/transcribe?language=hi-IN', {
        method: 'POST',
        headers: { 'Content-Type': 'audio/wav' },
        body: wavSample,
      });

      assert.equal(res.status, 200);
      assert.ok(capturedUrl.includes('model=nova-3'));
      assert.ok(capturedUrl.includes('language=hi'));
      assert.equal(capturedAuth, 'Token dg-test-key');
      assert.equal(res.json.transcript, 'Railway station jana hai');
      assert.equal(res.json.confidence, 0.94);
      assert.equal(res.json.provider, 'deepgram');
    } finally {
      globalThis.fetch = origFetch;
      (env as any).DEEPGRAM_API_KEY = origDg;
    }
  });

  it('POST /api/voice/transcribe returns 503 when DEEPGRAM_API_KEY is unset and 400 on empty audio', async () => {
    const origDg = env.DEEPGRAM_API_KEY;
    try {
      (env as any).DEEPGRAM_API_KEY = '';
      const unconfigured = await requestVoice('/api/voice/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'audio/wav' },
        body: Buffer.alloc(64),
      });
      assert.equal(unconfigured.status, 503);

      (env as any).DEEPGRAM_API_KEY = 'dg-test-key';
      const emptyAudio = await requestVoice('/api/voice/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'audio/wav' },
        body: Buffer.alloc(0),
      });
      assert.equal(emptyAudio.status, 400);
    } finally {
      (env as any).DEEPGRAM_API_KEY = origDg;
    }
  });

  it('POST /api/voice/tts calls Murf /v1/speech/generate with api-key header and returns base64 audio', async () => {
    const origFetch = globalThis.fetch;
    const origMurf = env.MURF_API_KEY;
    (env as any).MURF_API_KEY = 'ap2_test_murf_key';

    let capturedApiKey = '';
    let capturedBody: any = null;

    (globalThis as any).fetch = async (url: string | URL, init?: RequestInit) => {
      const urlStr = String(url);
      if (urlStr === 'https://api.murf.ai/v1/speech/generate') {
        capturedApiKey = String((init?.headers as Record<string, string>)?.['api-key'] || '');
        capturedBody = JSON.parse(String(init?.body || '{}'));
        return new Response(
          JSON.stringify({ encodedAudio: 'SUQzBAAAAAA=' }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return origFetch(url as any, init);
    };

    try {
      const res = await requestVoice('/api/voice/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: 'Namaskar', language: 'hi', voiceRate: 0.86 }),
      });

      assert.equal(res.status, 200);
      assert.equal(capturedApiKey, 'ap2_test_murf_key');
      assert.equal(capturedBody.voiceId, 'hi-IN-pranav');
      assert.equal(capturedBody.encodeAsBase64, true);
      assert.equal(res.json.audioBase64, 'SUQzBAAAAAA=');
      assert.equal(res.json.provider, 'murf');
    } finally {
      globalThis.fetch = origFetch;
      (env as any).MURF_API_KEY = origMurf;
    }
  });

  it('POST /api/voice/tts returns 502 when Murf rejects API key and 400 on invalid input', async () => {
    const origFetch = globalThis.fetch;
    const origMurf = env.MURF_API_KEY;
    (env as any).MURF_API_KEY = 'ap2_inactive';

    (globalThis as any).fetch = async (url: string | URL, init?: RequestInit) => {
      if (String(url) === 'https://api.murf.ai/v1/speech/generate') {
        return new Response(JSON.stringify({ error_code: 403 }), { status: 403 });
      }
      return origFetch(url as any, init);
    };

    try {
      const invalidBody = await requestVoice('/api/voice/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: '' }),
      });
      assert.equal(invalidBody.status, 400);

      const rejected = await requestVoice('/api/voice/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: 'Hello', language: 'en' }),
      });
      assert.equal(rejected.status, 502);
    } finally {
      globalThis.fetch = origFetch;
      (env as any).MURF_API_KEY = origMurf;
    }
  });
});
