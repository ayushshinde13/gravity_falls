import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { evaluateUtterance } from '../src/lib/speech/nlu.js';

describe('NLU Native Script & Keyword Dictionary', () => {
  it('detects Hindi native script cab booking', () => {
    const res = evaluateUtterance('मुझे रेलवे स्टेशन जाना है, नॉन-एसी कैब बुक करो', 'hi', null, null, false);
    assert.equal(res.task, 'book_cab');
  });

  it('detects Devanagari electricity bill payment', () => {
    const res = evaluateUtterance('बिजली का बिल भरना है', 'hi', null, null, false);
    assert.equal(res.task, 'pay_bill');
  });

  it('detects Hindi medicine reminder', () => {
    const res = evaluateUtterance('रात 8 बजे दवाई का रिमाइंडर लगाओ', 'hi', null, null, false);
    assert.equal(res.task, 'set_reminder');
  });

  it('detects emergency/SOS from English and Hindi keywords', () => {
    const resEn = evaluateUtterance('Emergency SOS, please help me', 'en', null, null, false);
    assert.equal(resEn.task, 'send_sos');
    assert.equal(resEn.triggerEmergency, true);

    const resHi = evaluateUtterance('बचाओ मदद करो', 'hi', null, null, false);
    assert.equal(resHi.task, 'send_sos');
    assert.equal(resHi.triggerEmergency, true);
  });

  it('resolves Call Rahul with aligned phone mask and requires confirmation', () => {
    const res = evaluateUtterance('Call Rahul', 'en', null, null, false);
    assert.equal(res.task, 'call_contact');
    assert.equal(res.needsConfirmation, true);
    assert.equal(res.details?.task, 'call_contact');
    if (res.details?.task === 'call_contact') {
      assert.equal(res.details.data.contactName, 'Rahul');
      assert.equal(res.details.data.phoneMask, '+91 98110 •••45');
    }
  });
});
