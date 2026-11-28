import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isExplicitYes, isExplicitNo } from '../src/lib/speech/yesNo.js';

describe('yesNo helpers', () => {
  it('correctly matches yes words', () => {
    const yesInputs = [
      'haan',
      'hyan',
      'ha',
      'yes',
      'thik ache',
      'okay',
      'ji',
      'হ্যাঁ',
      'हाँ',
      'haanji',
      'ok thik ache',
    ];

    for (const input of yesInputs) {
      assert.equal(isExplicitYes(input), true, `Expected "${input}" to be recognized as YES`);
      assert.equal(isExplicitNo(input), false, `Expected "${input}" NOT to be recognized as NO`);
    }
  });

  it('correctly matches no words', () => {
    const noInputs = [
      'na',
      'nahi',
      'cancel',
      'thak',
      'না',
      'नहीं',
      'stop',
      'ruko',
    ];

    for (const input of noInputs) {
      assert.equal(isExplicitNo(input), true, `Expected "${input}" to be recognized as NO`);
      assert.equal(isExplicitYes(input), false, `Expected "${input}" NOT to be recognized as YES`);
    }
  });

  it('rejects ambiguous or irrelevant input', () => {
    assert.equal(isExplicitYes('howrah jabo'), false);
    assert.equal(isExplicitNo('howrah jabo'), false);
    assert.equal(isExplicitYes(''), false);
    assert.equal(isExplicitNo(''), false);
  });
});
