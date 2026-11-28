import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { fuzzyMatchContact } from '../src/lib/speech/nameMatch.js';
import type { SavedContact } from '../src/types/intent.js';

const DEMO_CONTACTS: SavedContact[] = [
  {
    id: 'c1',
    name: 'Rahul',
    relation: 'Son',
    phoneMask: '+91 98310 •••45',
    aliases: ['rahul', 'chele', 'beta', 'son', 'রাহুল'],
    isEmergency: true,
  },
  {
    id: 'c2',
    name: 'Riya',
    relation: 'Daughter',
    phoneMask: '+91 98300 •••12',
    aliases: ['riya', 'meye', 'beti', 'রিয়া'],
    isEmergency: true,
  },
  {
    id: 'c3',
    name: 'Dr. Sen',
    relation: 'Neighbour & Doctor',
    phoneMask: '+91 98301 •••88',
    aliases: ['dr sen', 'sen', 'doctor', 'ডাক্তার'],
  },
];

describe('fuzzyMatchContact', () => {
  it('matches direct contact names', () => {
    const match = fuzzyMatchContact('Call Rahul now', DEMO_CONTACTS);
    assert.equal(match?.name, 'Rahul');
  });

  it('matches Bengali aliases and relations', () => {
    const match = fuzzyMatchContact('Amar chele ke phone lagao', DEMO_CONTACTS);
    assert.equal(match?.name, 'Rahul');

    const match2 = fuzzyMatchContact('Meye ke call koro', DEMO_CONTACTS);
    assert.equal(match2?.name, 'Riya');
  });

  it('handles minor typos via Levenshtein distance', () => {
    const match = fuzzyMatchContact('Call Rahool please', DEMO_CONTACTS);
    assert.equal(match?.name, 'Rahul');
  });

  it('returns null when no contact matches', () => {
    const match = fuzzyMatchContact('Call stranger', DEMO_CONTACTS);
    assert.equal(match, null);
  });
});
