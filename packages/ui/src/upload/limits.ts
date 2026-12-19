// A small "no more than N in a window" counter, kept in memory. On Vercel each running copy of the site keeps its own
// count, so this slows a determined person down rather than stopping them; Turnstile (one solved check per request)
// and the 40 MB / 10 file caps are the other layers. Anything stricter needs a shared store (audit 005, Phase 4).
export function createLimiter({ max, windowMs, now = () => Date.now() }: { max: number; windowMs: number; now?: () => number }) {
  const hits = new Map<string, { t: number; cost: number }[]>();
  return function allow(key: string, cost = 1): boolean {
    const t = now();
    const recent = (hits.get(key) ?? []).filter((h) => h.t > t - windowMs);
    const used = recent.reduce((n, h) => n + h.cost, 0);
    if (used + cost > max) {
      hits.set(key, recent);
      return false;
    }
    recent.push({ t, cost });
    hits.set(key, recent);
    if (hits.size > 5000) for (const [k, v] of hits) if (v.every((h) => h.t <= t - windowMs)) hits.delete(k); // keep memory bounded
    return true;
  };
}
