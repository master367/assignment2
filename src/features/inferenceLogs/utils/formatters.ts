const timestampCache = new Map<string, string>();

export function formatLogTimestamp(iso: string): string {
  const cached = timestampCache.get(iso);
  if (cached) return cached;

  const formatted = new Date(iso).toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  if (timestampCache.size > 10_000) {
    timestampCache.clear();
  }
  timestampCache.set(iso, formatted);
  return formatted;
}
