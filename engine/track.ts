import type { Point } from './roads';
import type { Terrain } from './terrain';

/** A line through space that can be asked for the point at any distance along it. */
export class Path {
  readonly length: number;
  private readonly at: Float32Array;

  constructor(readonly points: readonly Point[]) {
    this.at = new Float32Array(points.length);
    for (let i = 1; i < points.length; i += 1) {
      const [p, q] = [points[i - 1]!, points[i]!];
      this.at[i] = this.at[i - 1]! + Math.hypot(q.x - p.x, q.z - p.z);
    }
    this.length = this.at.at(-1) ?? 0;
  }

  /** Writes the point at `metre` into `out`, moved `left` metres to the left of the way ahead. */
  point(metre: number, out: Point, left = 0) {
    const m = Math.min(this.length, Math.max(0, metre));
    let [lo, hi] = [0, this.points.length - 1];
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (this.at[mid]! <= m) lo = mid;
      else hi = mid;
    }
    const [p, q] = [this.points[lo]!, this.points[hi]!];
    const span = this.at[hi]! - this.at[lo]! || 1;
    const t = (m - this.at[lo]!) / span;
    const over = metre - m;
    const [dx, dz] = [(q.x - p.x) / span, (q.z - p.z) / span];
    out.x = p.x + (q.x - p.x) * t + dx * over + dz * left;
    out.y = p.y + (q.y - p.y) * t;
    out.z = p.z + (q.z - p.z) * t + dz * over - dx * left;
    return out;
  }
}

/** Corners rounded off and points spread evenly, for driving and flying along. */
export function smooth(points: readonly Point[], step: number, rounds = 2): Point[] {
  const raw = new Path(points);
  const n = Math.max(2, Math.round(raw.length / step));
  let out = Array.from({ length: n + 1 }, (_, i) =>
    raw.point((raw.length * i) / n, { x: 0, y: 0, z: 0 }),
  );
  for (let r = 0; r < rounds; r += 1) {
    out = out.map((p, i) => {
      const [a, b] = [out[i - 1], out[i + 1]];
      if (!a || !b) return p;
      return {
        x: (a.x + p.x * 2 + b.x) / 4,
        y: (a.y + p.y * 2 + b.y) / 4,
        z: (a.z + p.z * 2 + b.z) / 4,
      };
    });
  }
  return out;
}

export interface TrackFile {
  step: number;
  at: number[];
  x: number[];
  z: number[];
  h: number[];
}

/** Turns a stored line into points in the city. `h` is the height of the rails above the ground. */
export function railPoints(file: TrackFile, terrain: Terrain): Point[] {
  let [x, z] = [0, 0];
  const points = file.x.map((dx, i) => {
    x += dx;
    z += file.z[i]!;
    return { x: x / 10, y: 0, z: z / 10 };
  });
  const ground = points.map((p) => terrain.height(p.x, p.z));
  // Rails run level over small dips in the ground.
  const level = average(ground, 12);
  // Heights are stored in whole metres, so the steps between them are smoothed into a slope.
  const height = average(average(file.h, 4), 4);
  for (const [i, p] of points.entries()) p.y = level[i]! + height[i]!;
  return points;
}

/** Every value becomes the mean of itself and its neighbours on both sides. */
function average(list: readonly number[], reach: number) {
  return list.map((_, i) => {
    let [sum, n] = [0, 0];
    for (let k = -reach; k <= reach; k += 1) {
      const v = list[i + k];
      if (v !== undefined) [sum, n] = [sum + v, n + 1];
    }
    return sum / n;
  });
}
