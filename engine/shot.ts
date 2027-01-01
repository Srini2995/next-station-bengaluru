/** Where the camera looks and from how far. Angles are in degrees. */
export interface Shot {
  /** Metres east and south of Vidhana Soudha. */
  x: number;
  z: number;
  /** Metres above the ground there. */
  up: number;
  distance: number;
  /** Compass direction the camera looks in: 0 is north, 90 is east. */
  turn: number;
  /** How far it looks down: 0 is level, 90 is straight down. */
  tilt: number;
}

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smoothstep = (a: number, b: number, v: number) =>
  settle(Math.min(1, Math.max(0, (v - a) / (b - a))));
const arc = (a: number, b: number, t: number) => a + (((((b - a) % 360) + 540) % 360) - 180) * t;

/** Between two shots. Distance changes by ratio, so that flying out and in feels even. */
export function between(a: Shot, b: Shot, t: number): Shot {
  const d = Math.exp(lerp(Math.log(a.distance), Math.log(b.distance), t));
  // Move across the ground mostly while high up, or the ground rushes past.
  const span = Math.abs(b.distance - a.distance);
  const k =
    span < 1
      ? t
      : lerp(
          t,
          b.distance < a.distance ? 1 - (d - b.distance) / span : (d - a.distance) / span,
          0.72,
        );
  return {
    x: lerp(a.x, b.x, k),
    z: lerp(a.z, b.z, k),
    up: lerp(a.up, b.up, t),
    distance: d,
    turn: arc(a.turn, b.turn, t),
    tilt: lerp(a.tilt, b.tilt, t),
  };
}

export const settle = (t: number) => t * t * (3 - 2 * t);

/** A flight that rises first when the two ends are far apart. */
export function flight(a: Shot, b: Shot, t: number): Shot {
  const s = between(a, b, settle(t));
  const gap = Math.hypot(a.x - b.x, a.z - b.z);
  const peak = Math.min(14_000, gap * 0.62);
  const hump = Math.sin(Math.PI * t) ** 1.3;
  const k = settle(settle(t));
  return {
    ...s,
    x: lerp(a.x, b.x, k),
    z: lerp(a.z, b.z, k),
    distance: Math.max(s.distance, s.distance + (peak - s.distance) * hump),
    tilt: lerp(s.tilt, Math.max(s.tilt, 52), hump * Math.min(1, gap / 6000)),
  };
}
