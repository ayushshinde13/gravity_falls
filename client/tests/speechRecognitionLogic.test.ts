import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  classifySpeechErrorAction,
  shouldScheduleSilenceOnInterim,
} from '../src/lib/speech/engines/types';

describe('useSpeechRecognition error classification (no token-error retry loop)', () => {
  it('routes token-error, audio-capture, socket-error, network, and language-not-supported to fatal-error', () => {
    assert.equal(classifySpeechErrorAction('token-error'), 'fatal-error');
    assert.equal(classifySpeechErrorAction('audio-capture'), 'fatal-error');
    assert.equal(classifySpeechErrorAction('socket-error'), 'fatal-error');
    assert.equal(classifySpeechErrorAction('network'), 'fatal-error');
    assert.equal(classifySpeechErrorAction('language-not-supported'), 'fatal-error');
  });

  it('routes unsupported to unsupported, permission errors to permission-denied, and no-speech to silence', () => {
    assert.equal(classifySpeechErrorAction('unsupported'), 'unsupported');
    assert.equal(classifySpeechErrorAction('not-allowed'), 'permission-denied');
    assert.equal(classifySpeechErrorAction('service-not-allowed'), 'permission-denied');
    assert.equal(classifySpeechErrorAction('no-speech'), 'silence');
    assert.equal(classifySpeechErrorAction('aborted'), 'ignore');
  });

  it('only routes timeout to retry-low-confidence', () => {
    assert.equal(classifySpeechErrorAction('timeout'), 'retry-low-confidence');
  });

  it('does not schedule silence timer on trailing onInterim after stopListening', () => {
    assert.equal(
      shouldScheduleSilenceOnInterim({ text: 'Howrah', gotResult: false, isStopped: true }),
      false
    );
    assert.equal(
      shouldScheduleSilenceOnInterim({ text: 'Howrah', gotResult: true, isStopped: false }),
      false
    );
    assert.equal(
      shouldScheduleSilenceOnInterim({ text: '   ', gotResult: false, isStopped: false }),
      false
    );
    assert.equal(
      shouldScheduleSilenceOnInterim({ text: 'Howrah', gotResult: false, isStopped: false }),
      true
    );
  });
});
