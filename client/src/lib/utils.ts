export function cn(...inputs: Array<string | false | null | undefined>): string {
  return inputs.filter(Boolean).join(' ');
}

export function formatTimeNow(locale: 'bn' | 'hi' | 'en'): string {
  const map = { bn: 'bn-IN', hi: 'hi-IN', en: 'en-IN' } as const;
  try {
    return new Intl.DateTimeFormat(map[locale], {
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date());
  } catch {
    return new Date().toLocaleTimeString();
  }
}

export function makeId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}
