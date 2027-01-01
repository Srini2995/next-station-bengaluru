import data from '@/content/metro.json';
import { DAY, dateKey, type CityTime } from './clock';

export type LineId = 'purple' | 'green' | 'yellow' | 'pink';
export type ServiceId = 'weekday' | 'monday' | 'holiday' | 'sunday';

export interface Station {
  id: string;
  /** Short everyday name: "Majestic". */
  name: string;
  /** Official name. */
  full: string;
  kn: string;
  lat: number;
  lon: number;
  lines: LineId[];
  level: 'underground' | 'ground' | 'elevated';
  exits: [name: string, lat: number, lon: number][];
}

export interface Line {
  id: LineId;
  name: string;
  color: string;
  km: number;
  stations: string[];
}

export interface Pattern {
  line: LineId;
  /** Positions in `stations`. */
  stops: number[];
  /** Seconds after the train leaves its first station. */
  arr: number[];
  dep: number[];
}

export const TIMETABLE_DATE = data.timetableDate;
export const lines = data.lines as Line[];
export const stations = data.stations as unknown as Station[];
export const patterns = data.patterns as Pattern[];

export const lineById = new Map(lines.map((line) => [line.id, line]));
export const stationIndex = new Map(stations.map((station, i) => [station.id, i]));
export const stationById = new Map(stations.map((station) => [station.id, station]));

export const slugOf = (station: Pick<Station, 'name'>) =>
  station.name
    .toLowerCase()
    .replaceAll('.', '')
    .replaceAll(/[^a-z0-9]+/g, '-')
    .replaceAll(/^-|-$/g, '');
export const stationBySlug = new Map(stations.map((station) => [slugOf(station), station]));

/** Departures of each pattern, in seconds after midnight, in order. */
const departures: Record<ServiceId, readonly (readonly number[])[]> = (() => {
  const all = {} as Record<ServiceId, number[][]>;
  for (const [id, byPattern] of Object.entries(data.services)) {
    all[id as ServiceId] = patterns.map((_, i) => {
      let t = 0;
      return ((byPattern as Record<string, number[]>)[String(i)] ?? []).map((gap) => (t += gap));
    });
  }
  return all;
})();

const special = data.dates as Record<string, ServiceId>;
/** Holidays with a fixed date. Festivals move every year, and the dataset only lists the ones already announced. */
const FIXED_HOLIDAYS = new Set(['0126', '0501', '0815', '1002', '1225']);

/** Which timetable runs on a day: Mondays start early, and holidays have their own. */
export function serviceOn(t: CityTime): ServiceId {
  const fixed = special[dateKey(t)];
  if (fixed) return fixed;
  if (FIXED_HOLIDAYS.has(dateKey(t).slice(4))) return 'holiday';
  if (t.weekday === 0) return 'sunday';
  return t.weekday === 1 ? 'monday' : 'weekday';
}

export const startsOf = (service: ServiceId, pattern: number) => departures[service][pattern] ?? [];

export interface Train {
  /** Stays the same for the whole trip. */
  key: string;
  pattern: number;
  line: LineId;
  /** Seconds since it left its first station. */
  elapsed: number;
  /** Place in `pattern.stops` of the station it is at, or left last. */
  at: number;
  /** 0 at that station, 1 at the next one. */
  along: number;
  stopped: boolean;
}

/** First place in a sorted list that is above the value. */
export function after(list: readonly number[], value: number) {
  let [lo, hi] = [0, list.length];
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (list[mid]! <= value) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

const TOP_SPEED = 80 / 3.6;
const PULL = 0.9;

/** How far a train is between two stations, from how long ago it left: it speeds up, runs, and brakes. */
export function ease(time: number, total: number, metres: number) {
  const t = Math.min(Math.max(time, 0), total);
  // The steady speed that covers the distance in exactly this time.
  const disc = total * total - (4 * metres) / PULL;
  const v =
    disc > 0 ? Math.min(TOP_SPEED, (PULL * (total - Math.sqrt(disc))) / 2) : (2 * metres) / total;
  const ramp = disc > 0 ? v / PULL : total / 2;
  const a = v / ramp;
  const cruise = total - 2 * ramp;
  const full = a * ramp * ramp + v * cruise;
  let d = 0;
  if (t < ramp) d = 0.5 * a * t * t;
  else if (t < ramp + cruise) d = 0.5 * a * ramp * ramp + v * (t - ramp);
  else d = full - 0.5 * a * (total - t) ** 2;
  return full > 0 ? d / full : 0;
}

/** Every train that is out at this moment. */
export function trainsAt(
  t: CityTime,
  metresBetweenStops: (pattern: number, at: number) => number = () => 1200,
): Train[] {
  const service = serviceOn(t);
  const out: Train[] = [];
  // Trains that left before midnight are still running just after it.
  for (const now of t.seconds < 2 * 3600 ? [t.seconds, t.seconds + DAY] : [t.seconds]) {
    for (const [p, pattern] of patterns.entries()) {
      const starts = startsOf(service, p);
      const length = pattern.arr.at(-1)!;
      for (
        let i = after(starts, now - length - 20);
        i < starts.length && starts[i]! <= now;
        i += 1
      ) {
        const elapsed = now - starts[i]!;
        if (elapsed > length) continue;
        const at = Math.max(0, after(pattern.arr, elapsed) - 1);
        const leaves = pattern.dep[at]!;
        const stopped = elapsed <= leaves || at === pattern.stops.length - 1;
        out.push({
          key: `${p}-${starts[i]}`,
          pattern: p,
          line: pattern.line,
          elapsed,
          at,
          along: stopped
            ? 0
            : ease(elapsed - leaves, pattern.arr[at + 1]! - leaves, metresBetweenStops(p, at)),
          stopped,
        });
      }
    }
  }
  return out;
}

export interface Departure {
  line: LineId;
  /** Id of the last station this train goes to. */
  to: string;
  /** Seconds after midnight. */
  time: number;
}

/** All trains that leave a station on a service day, in order. Trains that end there are left out. */
export function departuresFrom(stationId: string, service: ServiceId): Departure[] {
  const index = stationIndex.get(stationId);
  const out: Departure[] = [];
  for (const [p, pattern] of patterns.entries()) {
    const at = pattern.stops.indexOf(index ?? -1);
    if (at === -1 || at === pattern.stops.length - 1) continue;
    const to = stations[pattern.stops.at(-1)!]!.id;
    for (const start of startsOf(service, p))
      out.push({ line: pattern.line, to, time: start + pattern.dep[at]! });
  }
  return out.toSorted((a, b) => a.time - b.time);
}

/** Price of a token in rupees. */
export function fare(a: string, b: string): number {
  let [i, j] = [stationIndex.get(a)!, stationIndex.get(b)!];
  if (i === j) return 0;
  if (i > j) [i, j] = [j, i];
  const n = stations.length;
  const row = i * n - (i * (i + 1)) / 2;
  return Number(data.fares[row + (j - i - 1)]) * 10;
}
