import { LAT0, LON0 } from './geo';

const RAD = Math.PI / 180;

export interface SunPosition {
  /** Degrees above the horizon. Negative after sunset. */
  altitude: number;
  /** Degrees clockwise from north. */
  azimuth: number;
}

/** Where the sun is over Bengaluru. Good to about a tenth of a degree (NOAA's short formula). */
export function sunAt(ms: number): SunPosition {
  const d = ms / 86_400_000 + 2_440_587.5 - 2_451_545;
  const g = (357.529 + 0.98560028 * d) * RAD;
  const q = 280.459 + 0.98564736 * d;
  const l = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD;
  const e = (23.439 - 0.00000036 * d) * RAD;
  const ra = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l));
  const dec = Math.asin(Math.sin(e) * Math.sin(l));
  const sidereal = (18.697374558 + 24.06570982441908 * d) * 15 + LON0;
  const h = sidereal * RAD - ra;
  const lat = LAT0 * RAD;
  const alt = Math.asin(
    Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(h),
  );
  const az = Math.atan2(-Math.sin(h), Math.tan(dec) * Math.cos(lat) - Math.sin(lat) * Math.cos(h));
  return { altitude: alt / RAD, azimuth: (az / RAD + 360) % 360 };
}

/** Sunrise and sunset on the day of `ms`, as seconds after midnight in Bengaluru. */
export function sunTimes(ms: number): { rise: number; set: number } {
  const midnight = Math.floor((ms + 19_800_000) / 86_400_000) * 86_400_000 - 19_800_000;
  const cross = (from: number, to: number) => {
    let [a, b] = [from, to];
    const up = sunAt(midnight + b * 1000).altitude > sunAt(midnight + a * 1000).altitude;
    for (let i = 0; i < 24; i += 1) {
      const m = (a + b) / 2;
      // -0.833: the sun's own radius, plus the air bending its light.
      if (sunAt(midnight + m * 1000).altitude > -0.833 === up) b = m;
      else a = m;
    }
    return (a + b) / 2;
  };
  return { rise: cross(4 * 3600, 9 * 3600), set: cross(16 * 3600, 20 * 3600) };
}
