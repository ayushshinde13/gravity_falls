import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  isExplicitYes,
  isExplicitNo,
  isPureExplicitNo,
  checkAlternativesYesNo,
} from '../src/lib/speech/yesNo.js';

describe('yesNo helpers', () => {
  it('correctly matches yes words across Roman Hinglish and Devanagari scripts', () => {
    const yesInputs = [
      'haan',
      'ha',
      'yes',
      'theek hai',
      'okay',
      'ji',
      'जी',
      'हाँ',
      'हां',
      'ठीक है',
      'haanji',
      'ok thik hai',
    ];

    for (const input of yesInputs) {
      assert.equal(isExplicitYes(input), true, `Expected "${input}" to be recognized as YES`);
      assert.equal(isExplicitNo(input), false, `Expected "${input}" NOT to be recognized as NO`);
    }
  });

  it('correctly matches no words across Roman Hinglish and Devanagari scripts', () => {
    const noInputs = [
      'na',
      'nahi',
      'cancel',
      'no',
      'नहीं',
      'ना',
      'रुको',
      'रद्द',
    ];

    for (const input of noInputs) {
      assert.equal(isExplicitNo(input), true, `Expected "${input}" to be recognized as NO`);
      assert.equal(isExplicitYes(input), false, `Expected "${input}" NOT to be recognized as YES`);
    }
  });

  it('ensures whole-word matching so "na" never matches inside other words', () => {
    assert.equal(isExplicitNo('ananya'), false, 'ananya must NOT trigger No');
    assert.equal(isExplicitNo('banana'), false, 'banana must NOT trigger No');
    assert.equal(isExplicitNo('naam'), false, 'naam must NOT trigger No');
    assert.equal(isExplicitNo('jaana'), false, 'jaana must NOT trigger No');
    assert.equal(isExplicitNo('natraj'), false, 'natraj must NOT trigger No');
  });

  it('ensures whole-word matching so "ha" never matches inside other words', () => {
    assert.equal(isExplicitYes('sharma'), false, 'sharma must NOT trigger Yes');
    assert.equal(isExplicitYes('hospital'), false, 'hospital must NOT trigger Yes');
    assert.equal(isExplicitYes('haat'), false, 'haat must NOT trigger Yes');
    assert.equal(isExplicitYes('bahaar'), false, 'bahaar must NOT trigger Yes');
    assert.equal(isExplicitYes('hawa'), false, 'hawa must NOT trigger Yes');
  });

  it('rejects ambiguous or irrelevant input', () => {
    assert.equal(isExplicitYes('station jaana hai'), false);
    assert.equal(isExplicitNo('station jaana hai'), false);
    assert.equal(isExplicitYes(''), false);
    assert.equal(isExplicitNo(''), false);
  });

  it('evaluates all alternatives correctly', () => {
    assert.equal(checkAlternativesYesNo(['kahan jana', 'theek hai', 'unknown']), 'yes');
    assert.equal(checkAlternativesYesNo(['kuch', 'रद्द', 'something']), 'no');
    assert.equal(checkAlternativesYesNo(['okay, cancel']), 'no');
    assert.equal(checkAlternativesYesNo(['theek hai, nahi chahiye']), 'no');
    assert.equal(checkAlternativesYesNo(['railway station', 'airport']), null);
  });

  it('recognizes "not now", "no, not now", and polite mixed cancellations while rejecting corrections', () => {
    assert.equal(isExplicitNo('not now'), true);
    assert.equal(isExplicitYes('not now'), false);
    assert.equal(isPureExplicitNo('not now'), true);
    assert.equal(isPureExplicitNo('no, not now'), true);

    assert.equal(isPureExplicitNo('okay, cancel'), true);
    assert.equal(isPureExplicitNo('ok cancel it'), true);
    assert.equal(isPureExplicitNo('yes, cancel it'), true);
    assert.equal(isPureExplicitNo('theek hai, nahi chahiye'), true);

    assert.equal(isPureExplicitNo('no, make it AC'), false);
    assert.equal(isPureExplicitNo('no, change drop to Airport'), false);
    assert.equal(isPureExplicitNo('no, call Dr. Sharma'), false);
    assert.equal(isPureExplicitNo('nahi, Rahul ko call karo'), false);
  });
});
