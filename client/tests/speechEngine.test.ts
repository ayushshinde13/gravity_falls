import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getDefaultEngineChoice } from '../src/lib/speech/engines/index';
import {
  DeepgramEngine,
  resolveDeepgramLanguageParam,
} from '../src/lib/speech/engines/DeepgramEngine';
import { WisprEngine, buildWisprLanguageList } from '../src/lib/speech/engines/WisprEngine';
import {
  calculateRms,
  downsampleTo16k,
  encodeWav16k,
  float32ToInt16PCM,
  int16ToBase64,
} from '../src/lib/speech/audio/pcmEncoder';
import { fetchMurfTtsAudio } from '../src/hooks/useSpeechSynthesis';
import { LOW_CONFIDENCE_THRESHOLD } from '../src/lib/constants';
import type { SpeechError } from '../src/lib/speech/engines/types';

describe('Engine Selection & Configuration', () => {
  it('selects deepgram as the default STT engine', () => {
    assert.equal(getDefaultEngineChoice(), 'deepgram');
  });
});

describe('PCM Audio Encoding & Resampling', () => {
  it('resamples from 48000Hz to 16000Hz (3:1 ratio)', () => {
    const input = new Float32Array(480);
    for (let i = 0; i < input.length; i++) {
      input[i] = Math.sin((i / 480) * Math.PI * 2);
    }
    const output = downsampleTo16k(input, 48000, 16000);
    assert.equal(output.length, 160);
  });

  it('bypasses resampling when input is already 16000Hz', () => {
    const input = new Float32Array(160);
    const output = downsampleTo16k(input, 16000, 16000);
    assert.equal(output, input);
  });

  it('converts Float32 audio samples into 16-bit PCM with clamping', () => {
    const float32 = new Float32Array([-1.5, -1.0, 0, 0.5, 1.0, 2.0]);
    const int16 = float32ToInt16PCM(float32);

    assert.equal(int16[0], -32768); // Clamped minimum
    assert.equal(int16[1], -32768);
    assert.equal(int16[2], 0);
    assert.equal(int16[3], 16383); // ~0.5 * 32767
    assert.equal(int16[4], 32767); // Clamped maximum
    assert.equal(int16[5], 32767);
  });

  it('encodes Int16Array into valid Base64 string', () => {
    const int16 = new Int16Array([0, 1, 2, 3]);
    const b64 = int16ToBase64(int16);
    assert.equal(typeof b64, 'string');
    assert.ok(b64.length > 0);
  });
});

describe('Low Confidence & Broken Transcript Evaluation', () => {
  function evaluateConfidence(transcript: string, conf: number): 'low' | 'valid' {
    const trimmed = transcript.trim();
    const isTooShort = trimmed.length <= 1;
    const isBroken = trimmed === '...' || trimmed === '???';
    const isRealLowConf = conf > 0 && conf < LOW_CONFIDENCE_THRESHOLD;

    if (!trimmed || isTooShort || isBroken || isRealLowConf) {
      return 'low';
    }
    return 'valid';
  }

  it('rejects empty or whitespace-only transcripts as low confidence', () => {
    assert.equal(evaluateConfidence('', 0.9), 'low');
    assert.equal(evaluateConfidence('   ', 0.9), 'low');
  });

  it('rejects 1-character or broken noise transcripts as low confidence', () => {
    assert.equal(evaluateConfidence('a', 0.8), 'low');
    assert.equal(evaluateConfidence('.', 0.9), 'low');
    assert.equal(evaluateConfidence('...', 0.95), 'low');
    assert.equal(evaluateConfidence('???', 0.95), 'low');
  });

  it('does NOT reject confidence of 0 alone if text is substantive (Chrome/Wispr quirk)', () => {
    assert.equal(evaluateConfidence('Station jabo cab lagbe', 0), 'valid');
    assert.equal(evaluateConfidence('হাওড়া যাব', 0), 'valid');
  });

  it('rejects real low confidence below threshold', () => {
    assert.equal(evaluateConfidence('Book cab', 0.45), 'low');
    assert.equal(evaluateConfidence('Station jabo', 0.64), 'low');
    assert.equal(evaluateConfidence('Station jabo', 0.75), 'valid');
  });
});

describe('Wispr Flow Fallback Chain & Socket Flow (Mocked)', () => {
  // Minimal EventEmitter mock for WebSocket
  class MockWebSocket {
    static OPEN = 1;
    readyState = MockWebSocket.OPEN;
    onopen: (() => void) | null = null;
    onmessage: ((e: { data: string }) => void) | null = null;
    onerror: (() => void) | null = null;
    onclose: (() => void) | null = null;
    sentMessages: string[] = [];

    send(data: string) {
      this.sentMessages.push(data);
    }
    close() {
      this.readyState = 3;
      this.onclose?.();
    }
  }

  it('handles successful message stream from Wispr WebSocket protocol', () => {
    const ws = new MockWebSocket();
    const interimResults: string[] = [];
    let finalResult: string | null = null;

    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.is_final) {
        finalResult = data.transcript;
      } else {
        interimResults.push(data.transcript);
      }
    };

    // Simulate Wispr partial message
    ws.onmessage({
      data: JSON.stringify({
        type: 'transcription',
        status: 'success',
        transcript: 'Station',
        is_final: false,
      }),
    });

    // Simulate Wispr final message
    ws.onmessage({
      data: JSON.stringify({
        type: 'transcription',
        status: 'success',
        transcript: 'Station jabo cab lagbe',
        is_final: true,
      }),
    });

    assert.deepEqual(interimResults, ['Station']);
    assert.equal(finalResult, 'Station jabo cab lagbe');
  });

  it('handles socket error and triggers speech error callback', () => {
    const ws = new MockWebSocket();
    let errorFired = false;
    let errorMessage = '';

    const onError = (error: { type: string; message: string }) => {
      errorFired = true;
      errorMessage = error.message;
    };

    ws.onerror = () => {
      onError({ type: 'socket-error', message: 'Wispr socket encountered an error' });
    };

    ws.onerror();

    assert.equal(errorFired, true);
    assert.ok(errorMessage.includes('Wispr socket'));
  });

  it('handles premature socket close', () => {
    const ws = new MockWebSocket();
    let closedPrematurely = false;

    ws.onclose = () => {
      closedPrematurely = true;
    };

    ws.close();
    assert.equal(closedPrematurely, true);
  });
});

describe('WisprEngine real class protocol, audio routing, and lifecycle', () => {
  function setupBrowserMocks(options?: { tokenStatus?: number }) {
    const g = globalThis as Record<string, unknown>;
    const prevWindow = g.window;
    const prevWebSocket = g.WebSocket;
    const prevFetch = g.fetch;

    const createdSockets: Array<{
      url: string;
      readyState: number;
      sentMessages: string[];
      closed: boolean;
      onopen: (() => void) | null;
      onmessage: ((e: { data: string }) => void) | null;
      onerror: ((e: unknown) => void) | null;
      onclose: (() => void) | null;
      send: (data: string) => void;
      close: () => void;
    }> = [];

    const audioSpies = {
      gainCreated: false,
      gainValue: -1,
      processorConnectedTo: null as unknown,
      gainConnectedTo: null as unknown,
      destinationNode: { id: 'audio-destination' },
    };

    class StubWebSocket {
      static OPEN = 1;
      static CLOSED = 3;
      url: string;
      readyState = 1;
      sentMessages: string[] = [];
      closed = false;
      onopen: (() => void) | null = null;
      onmessage: ((e: { data: string }) => void) | null = null;
      onerror: ((e: unknown) => void) | null = null;
      onclose: (() => void) | null = null;

      constructor(url: string) {
        this.url = url;
        createdSockets.push(this);
      }

      send(data: string) {
        this.sentMessages.push(data);
      }

      close() {
        this.closed = true;
        this.readyState = 3;
        this.onclose?.();
      }
    }

    class StubAudioContext {
      sampleRate = 48000;
      destination = audioSpies.destinationNode;

      createMediaStreamSource() {
        return {
          connect: () => {},
        };
      }

      createScriptProcessor() {
        return {
          onaudioprocess: null,
          connect: (target: unknown) => {
            audioSpies.processorConnectedTo = target;
          },
          disconnect: () => {},
        };
      }

      createGain() {
        audioSpies.gainCreated = true;
        const gainNode = {
          gain: {
            set value(v: number) {
              audioSpies.gainValue = v;
            },
            get value() {
              return audioSpies.gainValue;
            },
          },
          connect: (target: unknown) => {
            audioSpies.gainConnectedTo = target;
          },
          disconnect: () => {},
        };
        return gainNode;
      }

      close() {
        return Promise.resolve();
      }
    }

    g.WebSocket = StubWebSocket;
    g.window = {
      navigator: {
        mediaDevices: {
          getUserMedia: async () => ({
            getTracks: () => [{ stop: () => {} }],
          }),
        },
      },
      AudioContext: StubAudioContext,
    };
    g.fetch = async () => {
      const status = options?.tokenStatus ?? 200;
      return {
        ok: status >= 200 && status < 300,
        status,
        json: async () => (status === 200 ? { token: 'wispr-test-token' } : { error: 'unavail' }),
      };
    };

    const restore = () => {
      if (prevWindow === undefined) delete g.window;
      else g.window = prevWindow;

      if (prevWebSocket === undefined) delete g.WebSocket;
      else g.WebSocket = prevWebSocket;

      if (prevFetch === undefined) delete g.fetch;
      else g.fetch = prevFetch;
    };

    return { createdSockets, audioSpies, restore };
  }

  it('honors overrideLocale in buildWisprLanguageList and WebSocket start handshake', async () => {
    assert.deepEqual(buildWisprLanguageList({ language: 'en', overrideLocale: 'hi-IN' }), [
      'hi',
      'en',
      'bn',
    ]);
    assert.deepEqual(buildWisprLanguageList({ language: 'en', overrideLocale: 'bn-IN' }), [
      'bn',
      'en',
      'hi',
    ]);

    const { createdSockets, audioSpies, restore } = setupBrowserMocks();
    try {
      const engine = new WisprEngine({
        onInterim: () => {},
        onFinal: () => {},
        onError: () => {},
      });

      await engine.start({ language: 'en', overrideLocale: 'hi-IN' });
      assert.equal(createdSockets.length, 1);
      createdSockets[0].onopen?.();

      const startPayload = JSON.parse(createdSockets[0].sentMessages[0]);
      assert.equal(startPayload.type, 'start');
      assert.deepEqual(startPayload.language, ['hi', 'en', 'bn']);

      assert.equal(audioSpies.gainCreated, true);
      assert.equal(audioSpies.gainValue, 0);
      assert.notEqual(audioSpies.processorConnectedTo, audioSpies.destinationNode);
      assert.equal(audioSpies.gainConnectedTo, audioSpies.destinationNode);

      engine.abort();
    } finally {
      restore();
    }
  });

  it('keeps WebSocket open during stop() commit grace window until final transcript arrives', async () => {
    const { createdSockets, restore } = setupBrowserMocks();
    try {
      let finalTranscript = '';
      const errors: SpeechError[] = [];

      const engine = new WisprEngine(
        {
          onInterim: () => {},
          onFinal: (text) => {
            finalTranscript = text;
          },
          onError: (err) => errors.push(err),
        },
        { commitGraceMs: 250, inactivityTimeoutMs: 5000 }
      );

      await engine.start({ language: 'en' });
      const ws = createdSockets[0];
      ws.onopen?.();

      engine.stop();
      // Must send commit AND keep socket open during grace window
      const commitPayload = JSON.parse(ws.sentMessages[ws.sentMessages.length - 1]);
      assert.equal(commitPayload.type, 'commit');
      assert.equal(ws.closed, false);

      // Deliver final transcript inside grace window
      ws.onmessage?.({
        data: JSON.stringify({ is_final: true, transcript: 'Howrah Station' }),
      });

      assert.equal(finalTranscript, 'Howrah Station');
      assert.equal(ws.closed, true);
      assert.equal(errors.length, 0);
    } finally {
      restore();
    }
  });

  it('closes WebSocket immediately on abort() without waiting for commit grace', async () => {
    const { createdSockets, restore } = setupBrowserMocks();
    try {
      const engine = new WisprEngine(
        {
          onInterim: () => {},
          onFinal: () => {},
          onError: () => {},
        },
        { commitGraceMs: 2000, inactivityTimeoutMs: 5000 }
      );

      await engine.start({ language: 'en' });
      const ws = createdSockets[0];
      ws.onopen?.();

      engine.abort();
      assert.equal(ws.closed, true);
      assert.equal(engine.isListening(), false);
    } finally {
      restore();
    }
  });

  it('resets inactivity timeout on interim transcripts and times out only after inactivity', async () => {
    const { createdSockets, restore } = setupBrowserMocks();
    try {
      const errors: SpeechError[] = [];
      const interims: string[] = [];

      const engine = new WisprEngine(
        {
          onInterim: (t) => interims.push(t),
          onFinal: () => {},
          onError: (err) => errors.push(err),
        },
        { commitGraceMs: 100, inactivityTimeoutMs: 80 }
      );

      await engine.start({ language: 'en' });
      const ws = createdSockets[0];
      ws.onopen?.();

      await new Promise((r) => setTimeout(r, 45));
      ws.onmessage?.({ data: JSON.stringify({ is_final: false, transcript: 'Howrah' }) });
      assert.deepEqual(interims, ['Howrah']);

      // At 95ms total (50ms since interim), timeout must NOT have fired yet
      await new Promise((r) => setTimeout(r, 50));
      assert.equal(errors.length, 0);

      // Wait past 80ms of inactivity after interim -> timeout fires
      await new Promise((r) => setTimeout(r, 60));
      assert.equal(errors.length, 1);
      assert.equal(errors[0].type, 'timeout');
    } finally {
      restore();
    }
  });

  it('emits token-error when /api/voice/token responds with 503', async () => {
    const { restore } = setupBrowserMocks({ tokenStatus: 503 });
    try {
      const errors: SpeechError[] = [];
      const engine = new WisprEngine({
        onInterim: () => {},
        onFinal: () => {},
        onError: (err) => errors.push(err),
      });

      await assert.rejects(() => engine.start({ language: 'en' }));
      assert.equal(errors.length, 1);
      assert.equal(errors[0].type, 'token-error');
    } finally {
      restore();
    }
  });

  it('abort() while awaiting token fetch prevents WebSocket creation and getUserMedia', async () => {
    const { createdSockets, restore } = setupBrowserMocks();
    const g = globalThis as Record<string, unknown>;
    let resolveFetch!: (v: unknown) => void;
    let gumCalls = 0;
    g.fetch = () =>
      new Promise((res) => {
        resolveFetch = res;
      });
    const win = g.window as { navigator: { mediaDevices: { getUserMedia: () => Promise<unknown> } } };
    win.navigator.mediaDevices.getUserMedia = async () => {
      gumCalls += 1;
      return { getTracks: () => [] };
    };

    try {
      const errors: SpeechError[] = [];
      const engine = new WisprEngine({
        onInterim: () => {},
        onFinal: () => {},
        onError: (err) => errors.push(err),
      });

      const startPromise = engine.start({ language: 'en' });
      engine.abort();
      resolveFetch({
        ok: true,
        status: 200,
        json: async () => ({ token: 'late-token' }),
      });
      await startPromise;

      assert.equal(gumCalls, 0);
      assert.equal(createdSockets.length, 0);
      assert.equal(errors.length, 0);
    } finally {
      restore();
    }
  });

  it('abort() while awaiting getUserMedia stops acquired tracks and prevents WebSocket creation', async () => {
    const { createdSockets, restore } = setupBrowserMocks();
    const g = globalThis as Record<string, unknown>;
    let resolveGum!: (v: unknown) => void;
    let stoppedTracks = 0;
    const win = g.window as { navigator: { mediaDevices: { getUserMedia: () => Promise<unknown> } } };
    win.navigator.mediaDevices.getUserMedia = () =>
      new Promise((res) => {
        resolveGum = res;
      });

    try {
      const errors: SpeechError[] = [];
      const engine = new WisprEngine({
        onInterim: () => {},
        onFinal: () => {},
        onError: (err) => errors.push(err),
      });

      const startPromise = engine.start({ language: 'en' });
      // Wait a microtask so fetch completes and getUserMedia is awaited
      await Promise.resolve();
      await Promise.resolve();

      engine.abort();
      resolveGum({
        getTracks: () => [
          {
            stop: () => {
              stoppedTracks += 1;
            },
          },
        ],
      });
      await startPromise;

      assert.equal(stoppedTracks, 1);
      assert.equal(createdSockets.length, 0);
      assert.equal(errors.length, 0);
    } finally {
      restore();
    }
  });
});

describe('DeepgramEngine & Murf TTS Client Helpers', () => {
  it('resolves Deepgram language parameter honoring overrideLocale', () => {
    assert.equal(resolveDeepgramLanguageParam({ language: 'bn' }), 'bn-IN');
    assert.equal(resolveDeepgramLanguageParam({ language: 'hi' }), 'hi-IN');
    assert.equal(resolveDeepgramLanguageParam({ language: 'en' }), 'en-IN');
    assert.equal(resolveDeepgramLanguageParam({ language: 'mixed' }), 'multi');
    assert.equal(
      resolveDeepgramLanguageParam({ language: 'bn', overrideLocale: 'hi-IN' }),
      'hi-IN'
    );
  });

  it('encodes 16kHz PCM chunks into a valid RIFF/WAV header and calculates RMS', () => {
    assert.equal(calculateRms(new Float32Array([0, 0, 0, 0])), 0);
    assert.ok(calculateRms(new Float32Array([0.5, -0.5])) > 0.4);

    const wav = encodeWav16k([new Int16Array([100, -100, 200])], 16000);
    assert.equal(wav.length, 44 + 6);
    assert.equal(String.fromCharCode(wav[0], wav[1], wav[2], wav[3]), 'RIFF');
    assert.equal(String.fromCharCode(wav[8], wav[9], wav[10], wav[11]), 'WAVE');
    assert.equal(String.fromCharCode(wav[36], wav[37], wav[38], wav[39]), 'data');
  });

  it('emits token-error when /api/voice/status reports deepgramConfigured=false', async () => {
    const g = globalThis as Record<string, unknown>;
    const prevWindow = g.window;
    const prevFetch = g.fetch;

    g.window = {
      navigator: {
        mediaDevices: {
          getUserMedia: async () => ({ getTracks: () => [{ stop: () => {} }] }),
        },
      },
      AudioContext: class {},
    };
    g.fetch = async () => ({
      ok: true,
      status: 200,
      json: async () => ({ deepgramConfigured: false }),
    });

    try {
      const errors: SpeechError[] = [];
      const engine = new DeepgramEngine({
        onInterim: () => {},
        onFinal: () => {},
        onError: (err) => errors.push(err),
      });

      await assert.rejects(() => engine.start({ language: 'bn' }));
      assert.equal(errors.length, 1);
      assert.equal(errors[0].type, 'token-error');
    } finally {
      if (prevWindow === undefined) delete g.window;
      else g.window = prevWindow;
      if (prevFetch === undefined) delete g.fetch;
      else g.fetch = prevFetch;
    }
  });

  it('captures speech audio, uploads WAV to /api/voice/transcribe on stop(), and emits final transcript', async () => {
    const g = globalThis as Record<string, unknown>;
    const prevWindow = g.window;
    const prevFetch = g.fetch;

    let processorRef: { onaudioprocess: ((ev: any) => void) | null } | null = null;
    let transcribeUrl = '';

    class StubAudioContext {
      sampleRate = 16000;
      destination = {};
      createMediaStreamSource() {
        return { connect: () => {} };
      }
      createScriptProcessor() {
        processorRef = { onaudioprocess: null };
        return {
          ...processorRef,
          set onaudioprocess(fn: ((ev: any) => void) | null) {
            processorRef!.onaudioprocess = fn;
          },
          get onaudioprocess() {
            return processorRef!.onaudioprocess;
          },
          connect: () => {},
          disconnect: () => {},
        };
      }
      createGain() {
        return { gain: { value: 1 }, connect: () => {}, disconnect: () => {} };
      }
      close() {
        return Promise.resolve();
      }
    }

    g.window = {
      navigator: {
        mediaDevices: {
          getUserMedia: async () => ({ getTracks: () => [{ stop: () => {} }] }),
        },
      },
      AudioContext: StubAudioContext,
    };
    g.fetch = async (url: string) => {
      if (String(url).includes('/api/voice/status')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ deepgramConfigured: true }),
        };
      }
      transcribeUrl = String(url);
      return {
        ok: true,
        status: 200,
        json: async () => ({
          transcript: 'Howrah station jabo',
          alternatives: ['Howrah station jabo'],
          confidence: 0.92,
        }),
      };
    };

    try {
      const finals: Array<{ transcript: string; confidence: number }> = [];
      const interims: string[] = [];
      const engine = new DeepgramEngine({
        onInterim: (t) => interims.push(t),
        onFinal: (transcript, _alts, confidence) => finals.push({ transcript, confidence }),
        onError: () => {},
      });

      await engine.start({ language: 'bn' });
      assert.equal(engine.isListening(), true);

      // Simulate active speech frame above RMS threshold
      const speechBuffer = new Float32Array(512).fill(0.1);
      processorRef!.onaudioprocess?.({
        inputBuffer: { getChannelData: () => speechBuffer },
      });

      engine.stop();
      await new Promise((r) => setTimeout(r, 20));

      assert.equal(interims.length, 1);
      assert.ok(transcribeUrl.includes('/api/voice/transcribe?language=bn-IN'));
      assert.equal(finals.length, 1);
      assert.equal(finals[0].transcript, 'Howrah station jabo');
      assert.equal(finals[0].confidence, 0.92);
    } finally {
      if (prevWindow === undefined) delete g.window;
      else g.window = prevWindow;
      if (prevFetch === undefined) delete g.fetch;
      else g.fetch = prevFetch;
    }
  });

  it('fetchMurfTtsAudio returns data URI on 200 and clean null on 502/503 fallback', async () => {
    const g = globalThis as Record<string, unknown>;
    const prevFetch = g.fetch;

    try {
      g.fetch = async () => ({
        ok: true,
        status: 200,
        json: async () => ({ audioBase64: 'SUQzBAAAAAA=', mimeType: 'audio/mpeg' }),
      });
      const okResult = await fetchMurfTtsAudio('Namaskar', 'bn', 0.86);
      assert.equal(okResult.audioSrc, 'data:audio/mpeg;base64,SUQzBAAAAAA=');

      g.fetch = async () => ({
        ok: false,
        status: 502,
        json: async () => ({ error: 'rejected' }),
      });
      const fallbackResult = await fetchMurfTtsAudio('Namaskar', 'bn', 0.86);
      assert.equal(fallbackResult.audioSrc, null);
      assert.equal(fallbackResult.unavailableStatus, 502);
    } finally {
      if (prevFetch === undefined) delete g.fetch;
      else g.fetch = prevFetch;
    }
  });
});
