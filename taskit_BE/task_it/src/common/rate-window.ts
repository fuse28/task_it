/**
 * Counts events per key over a sliding time window, in memory. Used for limits that must follow
 * an account or an email address rather than an IP address (which an attacker can change), e.g.
 * failed logins for one account or emails sent to one address.
 *
 * In memory is enough for a single server instance; after a restart counts start again, which
 * only ever makes the limits more lenient for a moment.
 */
export class RateWindow {
  private readonly hits = new Map<string, number[]>();

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
  ) {}

  private recent(key: string) {
    const since = Date.now() - this.windowMs;
    const list = (this.hits.get(key) ?? []).filter((t) => t > since);
    if (list.length) this.hits.set(key, list);
    else this.hits.delete(key);
    // Drop stale keys now and then so the map can't grow without bound.
    if (this.hits.size > 10_000) {
      for (const [k, v] of this.hits) {
        if (v[v.length - 1] <= since) this.hits.delete(k);
      }
    }
    return list;
  }

  /** True if another event for this key would go over the limit. */
  isLimited(key: string) {
    return this.recent(key).length >= this.limit;
  }

  /** Records an event. */
  hit(key: string) {
    const list = this.recent(key);
    list.push(Date.now());
    this.hits.set(key, list);
  }

  /** Records an event if it fits; returns false (and records nothing) if over the limit. */
  tryHit(key: string) {
    if (this.isLimited(key)) return false;
    this.hit(key);
    return true;
  }

  clear(key: string) {
    this.hits.delete(key);
  }
}
