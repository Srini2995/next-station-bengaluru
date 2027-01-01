/** Bengaluru time, wherever the visitor is. India has one time zone and no summer time. */
const INDIA = 5.5 * 3600 * 1000;
export const DAY = 86_400;

export interface CityTime {
  /** Seconds since midnight in Bengaluru. */
  seconds: number;
  /** 0 is Sunday. */
  weekday: number;
  year: number;
  /** 1 to 12. */
  month: number;
  day: number;
}

export function cityTime(ms: number): CityTime {
  const d = new Date(ms + INDIA);
  return {
    seconds:
      d.getUTCHours() * 3600 +
      d.getUTCMinutes() * 60 +
      d.getUTCSeconds() +
      d.getUTCMilliseconds() / 1000,
    weekday: d.getUTCDay(),
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
  };
}

/** The moment in milliseconds when Bengaluru's clock reads this many seconds after midnight, on the same day. */
export function atSeconds(ms: number, seconds: number) {
  return Math.floor((ms + INDIA) / (DAY * 1000)) * DAY * 1000 - INDIA + seconds * 1000;
}

export const dateKey = (t: CityTime) =>
  `${t.year}${String(t.month).padStart(2, '0')}${String(t.day).padStart(2, '0')}`;

/** "6:05 am". Timetables run past midnight, so 25:10 is 1:10 am. */
export function clockText(seconds: number) {
  const s = ((Math.floor(seconds) % DAY) + DAY) % DAY;
  const h = Math.floor(s / 3600);
  return `${h % 12 || 12}:${String(Math.floor(s / 60) % 60).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}
