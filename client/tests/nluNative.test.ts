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

  it('asks for pickup location and destination location sequentially when user says "Book a cab"', () => {
    const turn1 = evaluateUtterance('Book a cab', 'en', null, null, false);
    assert.equal(turn1.task, 'book_cab');
    assert.equal(turn1.missingField, 'pickup');
    assert.equal(turn1.needsConfirmation, false);

    const turn2 = evaluateUtterance('Connaught Place', 'en', turn1.details, turn1.missingField, false);
    assert.equal(turn2.task, 'book_cab');
    assert.equal(turn2.missingField, 'drop');
    assert.equal(turn2.needsConfirmation, false);
    if (turn2.details?.task === 'book_cab') {
      assert.equal(turn2.details.data.pickup, 'Connaught Place');
    }

    const turn3 = evaluateUtterance('Airport', 'en', turn2.details, turn2.missingField, false);
    assert.equal(turn3.task, 'book_cab');
    assert.equal(turn3.missingField, 'ac');
    assert.equal(turn3.needsConfirmation, false);

    const turn4 = evaluateUtterance('AC cab', 'en', turn3.details, turn3.missingField, false);
    assert.equal(turn4.task, 'book_cab');
    assert.equal(turn4.missingField, 'provider');
    assert.equal(turn4.needsConfirmation, false);
    assert.match(turn4.replyText, /Ola ₹460/);
    assert.match(turn4.replyText, /Uber ₹480/);
    assert.match(turn4.replyText, /BluSmart ₹500/);

    const turn5 = evaluateUtterance('Uber', 'en', turn4.details, turn4.missingField, false);
    assert.equal(turn5.task, 'book_cab');
    assert.equal(turn5.missingField, null);
    assert.equal(turn5.needsConfirmation, true);
    if (turn5.details?.task === 'book_cab') {
      assert.equal(turn5.details.data.pickup, 'Connaught Place');
      assert.equal(turn5.details.data.drop, 'Airport');
      assert.equal(turn5.details.data.ac, true);
      assert.equal(turn5.details.data.provider, 'Uber');
      assert.equal(turn5.details.data.fareEstimate, 480);
    }
  });
});
