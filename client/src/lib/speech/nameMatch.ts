import type { SavedContact, SavedEssential } from '../../types/intent';
import { normalizeSpeechText } from './yesNo';

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i += 1) dp[i][0] = i;
  for (let j = 0; j <= n; j += 1) dp[0][j] = j;
  for (let i = 1; i <= m; i += 1) {
    for (let j = 1; j <= n; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function fuzzyMatchContact(text: string, contacts: SavedContact[]): SavedContact | null {
  const norm = normalizeSpeechText(text);
  if (!norm) return null;

  for (const contact of contacts) {
    const candidates = [contact.name, contact.relation, ...contact.aliases]
      .map((c) => normalizeSpeechText(c))
      .filter(Boolean);

    for (const candidate of candidates) {
      const boundaryRegex = new RegExp(`(?:^|\\s)${escapeRegExp(candidate)}(?:$|\\s)`);
      if (norm === candidate || boundaryRegex.test(norm)) {
        return contact;
      }
    }
  }

  const words = norm.split(' ').filter(Boolean);
  let best: { contact: SavedContact; score: number } | null = null;
  for (const word of words) {
    if (word.length < 4) continue;
    for (const contact of contacts) {
      const candidates = [contact.name, ...contact.aliases]
        .map((c) => normalizeSpeechText(c))
        .filter((c) => c.length >= 4 && !c.includes(' '));

      for (const candidate of candidates) {
        const maxDist = Math.min(word.length, candidate.length) >= 5 ? 2 : 1;
        const dist = levenshtein(word, candidate);
        if (dist <= maxDist && (!best || dist < best.score)) {
          best = { contact, score: dist };
        }
      }
    }
  }
  return best ? best.contact : null;
}

export function fuzzyMatchEssentials(text: string, essentials: SavedEssential[]): SavedEssential[] {
  const norm = normalizeSpeechText(text);
  if (!norm) return [];
  const tokens = new Set(norm.split(' ').filter(Boolean));
  return essentials.filter((item) =>
    item.aliases.some((alias) => {
      const a = normalizeSpeechText(alias);
      if (!a) return false;
      if (tokens.has(a)) return true;
      return a.length >= 3 && new RegExp(`(?:^|\\s)${escapeRegExp(a)}(?:$|\\s)`).test(norm);
    })
  );
}
