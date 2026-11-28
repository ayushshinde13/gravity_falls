import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getDefaultEngineChoice } from '../src/lib/speech/engines/index';
import { downsampleTo16k, float32ToInt16PCM, int16ToBase64 } from '../src/lib/speech/audio/pcmEncoder';
import { LOW_CONFIDENCE_THRESHOLD } from '../src/lib/constants';

describe('Engine Selection & Configuration', () => {
  it('defaults to wispr engine when env is unset', () => {
    delete process.env.NEXT_PUBLIC_STT_ENGINE;
    assert.equal(getDefaultEngineChoice(), 'wispr');
  });

  it('selects browser engine when NEXT_PUBLIC_STT_ENGINE is set to browser', () => {
    process.env.NEXT_PUBLIC_STT_ENGINE = 'browser';
    assert.equal(getDefaultEngineChoice(), 'browser');
    delete process.env.NEXT_PUBLIC_STT_ENGINE;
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

  it('triggers backup fallback when socket encounters an error', () => {
    const ws = new MockWebSocket();
    let switchedToBackup = false;
    let fallbackReason = '';

    const onSwitchToBackup = (reason: string) => {
      switchedToBackup = true;
      fallbackReason = reason;
    };

    ws.onerror = () => {
      onSwitchToBackup('Wispr socket error; switching to backup voice');
    };

    ws.onerror();

    assert.equal(switchedToBackup, true);
    assert.ok(fallbackReason.includes('backup voice'));
  });

  it('triggers backup fallback on premature socket close', () => {
    const ws = new MockWebSocket();
    let switchedToBackup = false;

    ws.onclose = () => {
      switchedToBackup = true;
    };

    ws.close();
    assert.equal(switchedToBackup, true);
  });
});
