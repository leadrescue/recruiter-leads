export type RateLimiterOptions = {
  readonly max: number;
  readonly windowMs: number;
  readonly now?: () => number;
};

export function createRateLimiter({ max, windowMs, now = Date.now }: RateLimiterOptions) {
  let hits: ReadonlyMap<string, readonly number[]> = new Map();

  function prune(at: number): ReadonlyMap<string, readonly number[]> {
    const next = new Map<string, readonly number[]>();
    for (const [key, times] of hits) {
      const recent = times.filter((t) => at - t < windowMs);
      if (recent.length > 0) next.set(key, recent);
    }
    return next;
  }

  return {
    check(key: string): boolean {
      const at = now();
      hits = prune(at);
      const recent = hits.get(key) ?? [];
      if (recent.length >= max) return false;
      hits = new Map(hits).set(key, [...recent, at]);
      return true;
    },
    reset(key: string): void {
      const next = new Map(hits);
      next.delete(key);
      hits = next;
    },
    size(): number {
      return hits.size;
    },
  };
}
