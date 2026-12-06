import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { fuzzyMatchContact } from '../src/lib/speech/nameMatch';
import { DEMO_CONTACTS } from '../src/lib/constants';

describe('fuzzyMatchContact', () => {
  it('aligns DEMO_CONTACTS with seeded Rahul, Riya, Dr. Sharma, and Ananya masks', () => {
    const riya = DEMO_CONTACTS.find((c) => c.id === 'c1');
    const rahul = DEMO_CONTACTS.find((c) => c.id === 'c2');
    const drSharma = DEMO_CONTACTS.find((c) => c.id === 'c3');
    const ananya = DEMO_CONTACTS.find((c) => c.id === 'c4');

    assert.equal(riya?.name, 'Riya');
    assert.equal(riya?.phoneMask, '+91 98100 •••21');
    assert.equal(rahul?.name, 'Rahul');
    assert.equal(rahul?.relation, 'Son');
    assert.equal(rahul?.phoneMask, '+91 98110 •••45');
    assert.equal(rahul?.isEmergency, true);
    assert.equal(drSharma?.name, 'Dr. Sharma');
    assert.equal(drSharma?.phoneMask, '+91 98101 •••65');
    assert.equal(drSharma?.isEmergency, true);
    assert.equal(ananya?.name, 'Ananya');
    assert.equal(ananya?.phoneMask, '+91 98104 •••23');
  });

  it('matches direct contact names across English and Hindi', () => {
    assert.equal(fuzzyMatchContact('Call Rahul now', DEMO_CONTACTS)?.name, 'Rahul');
    assert.equal(fuzzyMatchContact('राहुल को कॉल करो', DEMO_CONTACTS)?.name, 'Rahul');
  });

  it('matches Hindi aliases and relations', () => {
    const match = fuzzyMatchContact('Mere beta ko phone lagao', DEMO_CONTACTS);
    assert.equal(match?.name, 'Rahul');

    const match2 = fuzzyMatchContact('Beti ko call karo', DEMO_CONTACTS);
    assert.equal(match2?.name, 'Riya');
  });

  it('handles minor typos via Levenshtein distance', () => {
    const match = fuzzyMatchContact('Call Rahool please', DEMO_CONTACTS);
    assert.equal(match?.name, 'Rahul');
  });

  it('avoids substring false positives like "son" in "person" or "sharma" unrelated words', () => {
    assert.equal(fuzzyMatchContact('Call a person', DEMO_CONTACTS), null);
    assert.equal(fuzzyMatchContact('The chosen one', DEMO_CONTACTS), null);
  });

  it('blocks 4-letter dist=2 false positives like "Ring someone" and "Call best friend"', () => {
    assert.equal(fuzzyMatchContact('Ring someone', DEMO_CONTACTS), null);
    assert.equal(fuzzyMatchContact('Call best friend', DEMO_CONTACTS), null);
  });

  it('returns null when no contact matches', () => {
    const match = fuzzyMatchContact('Call stranger', DEMO_CONTACTS);
    assert.equal(match, null);
  });
});
