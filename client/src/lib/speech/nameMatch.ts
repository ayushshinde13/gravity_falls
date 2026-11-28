import type { SavedContact, SavedEssential } from '@/types/intent';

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

export function fuzzyMatchContact(text: string, contacts: SavedContact[]): SavedContact | null {
  const lower = text.toLowerCase();
  for (const contact of contacts) {
    if (lower.includes(contact.name.toLowerCase())) return contact;
    for (const alias of contact.aliases) {
      if (lower.includes(alias.toLowerCase())) return contact;
    }
  }

  const words = lower.replace(/[.,!?;:'"()\-–—।]/g, ' ').split(/\s+/).filter(Boolean);
  let best: { contact: SavedContact; score: number } | null = null;
  for (const word of words) {
    if (word.length < 3) continue;
    for (const contact of contacts) {
      const candidates = [contact.name.toLowerCase(), ...contact.aliases.map((a) => a.toLowerCase())];
      for (const candidate of candidates) {
        const dist = levenshtein(word, candidate);
        if (dist <= 2 && (!best || dist < best.score)) {
          best = { contact, score: dist };
        }
      }
    }
  }
  return best ? best.contact : null;
}

export function fuzzyMatchEssentials(text: string, essentials: SavedEssential[]): SavedEssential[] {
  const lower = text.toLowerCase();
  return essentials.filter((item) =>
    item.aliases.some((alias) => lower.includes(alias.toLowerCase()))
  );
}
