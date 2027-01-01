/** Auto fare set by the transport authority from 1 August 2025: 36 rupees for 2 km, then 18 a km. Half as much again from 10 pm to 5 am. */
export function autoFare(metres: number, seconds: number) {
  const day = 36 + Math.max(0, metres / 1000 - 2) * 18;
  const hour = Math.floor(seconds / 3600) % 24;
  return Math.round(hour >= 22 || hour < 5 ? day * 1.5 : day);
}

/** Typical speeds in km/h, door to door, used when no timetable exists. They are estimates, and the page says so. */
const ROAD_SPEED = { night: 32, day: 21, rush: 16 } as const;

export function roadSpeed(seconds: number, weekend: boolean) {
  const h = (seconds / 3600) % 24;
  if (h >= 22 || h < 6.5) return ROAD_SPEED.night;
  const rush = (h >= 8.5 && h < 11) || (h >= 17 && h < 21);
  return rush && !weekend ? ROAD_SPEED.rush : ROAD_SPEED.day;
}

export const roadMinutes = (metres: number, seconds: number, weekend: boolean) =>
  Math.max(2, Math.round((metres / 1000 / roadSpeed(seconds, weekend)) * 60));
