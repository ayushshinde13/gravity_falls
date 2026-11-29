import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { evaluateUtterance } from '../src/lib/speech/nlu.js';

describe('NLU Native Script & Keyword Dictionary', () => {
  it('detects Bengali native script cab booking', () => {
    const res = evaluateUtterance('হাওড়া যাব ক্যাব লাগবে', 'bn', null, null, false);
    assert.equal(res.task, 'book_cab');
  });

  it('detects Devanagari electricity bill payment', () => {
    const res = evaluateUtterance('बिजली का बिल भरना है', 'hi', null, null, false);
    assert.equal(res.task, 'pay_bill');
  });

  it('detects Bengali medicine reminder', () => {
    const res = evaluateUtterance('রাত আটটায় ওষুধের রিমাইন্ডার দাও', 'bn', null, null, false);
    assert.equal(res.task, 'set_reminder');
  });

  it('detects emergency/SOS from Bengali and Hindi keywords', () => {
    const resBn = evaluateUtterance('বাঁচাও জরুরি সাহায্য লাগবে', 'bn', null, null, false);
    assert.equal(resBn.task, 'send_sos');
    assert.equal(resBn.triggerEmergency, true);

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
      assert.equal(res.details.data.phoneMask, '+91 98310 •••45');
    }
  });
});
