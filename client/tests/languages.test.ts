import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { detectMixedLanguage } from '../src/lib/speech/languages.js';

describe('detectMixedLanguage', () => {
  it('detects Bengali native script', () => {
    assert.equal(detectMixedLanguage('আমি হাওড়া যাব', 'en'), 'bn');
  });

  it('detects Devanagari script', () => {
    assert.equal(detectMixedLanguage('मुझे स्टेशन जाना है', 'en'), 'hi');
  });

  it('detects Roman Bengali words', () => {
    assert.equal(detectMixedLanguage('ami station jabo, cab book koro', 'en'), 'bn');
    assert.equal(detectMixedLanguage('amar bari theke gari lagbe', 'en'), 'bn');
  });

  it('detects Roman Hindi words', () => {
    assert.equal(detectMixedLanguage('mujhe ghar jana hai cab bhejo', 'en'), 'hi');
  });

  it('falls back to provided default for neutral English', () => {
    assert.equal(detectMixedLanguage('book a cab to airport', 'en'), 'en');
  });
});
