// Simulated audience size. Viewers ramp up toward the configured cap, react to
// whether the streamer is talking, and wobble so the number feels real.

export class Audience {
  viewers = 0;
  peak = 0;
  likes = 0;
  private target = 0;
  private startedAt = Date.now();

  constructor(private cap: number) {
    this.viewers = Math.max(1, Math.round(Math.min(cap, 3 + Math.random() * 12)));
  }

  /** Secret button: a wave of new viewers that stays (as if the live jumped 3 minutes ahead). */
  surge() {
    this.startedAt -= 3 * 60_000;
    this.viewers = Math.round(Math.min(this.cap, this.viewers * 1.35 + this.cap * 0.08));
    this.peak = Math.max(this.peak, this.viewers);
  }

  /** Call about once per second. `talking` = the streamer spoke in the last ~8s. */
  tick(talking: boolean, hype: number): number {
    const minutes = (Date.now() - this.startedAt) / 60_000;
    // Reaches ~60% of the cap after 4 minutes, ~90% after 10, if the streamer keeps talking.
    const growth = 1 - Math.exp(-minutes / 4.5);
    const engagement = talking ? 1 : 0.55;
    this.target = this.cap * growth * engagement * (0.85 + Math.min(hype, 1) * 0.15);
    this.target = Math.max(this.target, Math.min(this.cap, 5));

    const gap = this.target - this.viewers;
    const step = gap * (gap > 0 ? 0.08 : 0.04);
    const noise = (Math.random() - 0.5) * Math.max(2, this.viewers * 0.01);
    this.viewers = Math.round(Math.min(this.cap, Math.max(1, this.viewers + step + noise)));
    this.peak = Math.max(this.peak, this.viewers);

    const likesNow = Math.random() < 0.6 ? Math.round(Math.sqrt(this.viewers) * (talking ? 0.6 : 0.2) * Math.random()) : 0;
    this.likes += likesNow;
    return likesNow;
  }
}

export function formatCount(n: number): string {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1).replace(".0", "") + "M";
  if (n >= 10_000) return Math.round(n / 1000) + "K";
  if (n >= 1_000) return (n / 1000).toFixed(1).replace(".0", "") + "K";
  return String(n);
}
