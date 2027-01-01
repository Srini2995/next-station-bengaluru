/** Metres east (x) and south (z) of Vidhana Soudha. The same numbers are in scripts/common.py. */
export const LAT0 = 12.9797;
export const LON0 = 77.5907;
const KY = 110648;
const KX = 111320 * Math.cos((LAT0 * Math.PI) / 180);

export interface XZ {
  x: number;
  z: number;
}

export const toXZ = (lat: number, lon: number): XZ => ({
  x: (lon - LON0) * KX,
  z: (LAT0 - lat) * KY,
});

export const distance = (a: XZ, b: XZ) => Math.hypot(a.x - b.x, a.z - b.z);

/** Straight-line metres between two places given as latitude and longitude. */
export function metresBetween(a: readonly [number, number], b: readonly [number, number]) {
  return distance(toXZ(a[0], a[1]), toXZ(b[0], b[1]));
}

/** Streets are never straight. 1.3 times the straight line is the usual rule for walking in a city. */
export const WALK_FACTOR = 1.3;
const WALK_METRES_A_MINUTE = 75;
export const walkMetres = (straight: number) => Math.round((straight * WALK_FACTOR) / 10) * 10;
export const walkMinutes = (metres: number) =>
  Math.max(1, Math.round(metres / WALK_METRES_A_MINUTE));
