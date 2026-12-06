import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { detectMixedLanguage } from '../src/lib/speech/languages.js';

describe('detectMixedLanguage', () => {
  it('detects Devanagari script', () => {
    assert.equal(detectMixedLanguage('मुझे स्टेशन जाना है', 'en'), 'hi');
  });

  it('detects Roman Hindi (Hinglish) words', () => {
    assert.equal(detectMixedLanguage('mujhe ghar jana hai cab bhejo', 'en'), 'hi');
    assert.equal(detectMixedLanguage('mera bijli bill bhar do', 'en'), 'hi');
  });

  it('falls back to provided default for neutral English', () => {
    assert.equal(detectMixedLanguage('book a cab to airport', 'en'), 'en');
  });
});
