/** How long the shortest tap counts, in milliseconds. */
const TAP = 130;

/** The keys that are down. A quick tap could fall between two frames, so every key counts for a moment at least. */
export class Held {
  private readonly keys = new Map<string, { since: number; gone: boolean; seen: boolean }>();

  get size() {
    return this.keys.size;
  }
  has(key: string) {
    return this.keys.has(key);
  }
  press(key: string, now = performance.now()) {
    const k = this.keys.get(key);
    if (k && !k.gone) return;
    this.keys.set(key, { since: now, gone: false, seen: false });
  }
  lift(key: string) {
    const k = this.keys.get(key);
    if (k) k.gone = true;
  }
  /** Call this once a frame, after the keys have done their work. */
  settle(now: number) {
    for (const [key, k] of this.keys) {
      if (k.gone && k.seen && now - k.since >= TAP) this.keys.delete(key);
      k.seen = true;
    }
  }
  clear() {
    this.keys.clear();
  }
}
