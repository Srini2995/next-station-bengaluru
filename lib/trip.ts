import { cityTime, DAY } from './clock';
import { autoFare, roadMinutes } from './fares';
import { metresBetween, walkMetres, walkMinutes } from './geo';
import {
  after,
  departuresFrom,
  fare,
  patterns,
  serviceOn,
  stationById,
  stationIndex,
  stations,
  type LineId,
  type Station,
} from './metro';
import { metroRoute, type Leg } from './route';

export interface Spot {
  name: string;
  at: readonly [lat: number, lon: number];
  /** Set when the spot is a metro station. */
  station?: string;
}

export interface MetroTrip {
  from: Station;
  to: Station;
  walk: [metres: number, metres: number];
  legs: Leg[];
  /** Rupees. */
  fare: number;
  /** Seconds after midnight when the first train leaves. Null when no more trains run today. */
  leaves: number | null;
  minutes: number;
}

export interface Trip {
  metres: number;
  metro: MetroTrip | null;
  auto: { minutes: number; fare: number };
  car: { minutes: number };
  walk: { minutes: number };
}

/** Roads in Bengaluru are about this much longer than a straight line. Used until the real roads have loaded. */
const ROAD_FACTOR = 1.35;

/** Goes to the platform: stairs, gate and security. */
const ENTER = 3 * 60;

const near = (spot: Spot, count: number) =>
  spot.station
    ? [{ station: stationById.get(spot.station)!, walk: 0 }]
    : stations
        .map((station) => ({
          station,
          walk: walkMetres(metresBetween(spot.at, [station.lat, station.lon])),
        }))
        .toSorted((a, b) => a.walk - b.walk)
        .slice(0, count);

/** Does a train that calls at `a` go on to `b`? */
function goesTo(line: LineId, a: string, b: string) {
  const [i, j] = [stationIndex.get(a)!, stationIndex.get(b)!];
  const last = new Set<string>();
  for (const p of patterns) {
    if (p.line !== line) continue;
    const at = p.stops.indexOf(i);
    if (at !== -1 && p.stops.indexOf(j, at + 1) !== -1) last.add(stations[p.stops.at(-1)!]!.id);
  }
  return last;
}

/** The next train from a station that will take you to another one, by the timetable of that day. */
export function nextTrain(line: LineId, from: string, to: string, ms: number, count = 1): number[] {
  const t = cityTime(ms);
  const ends = goesTo(line, from, to);
  const list = departuresFrom(from, serviceOn(t)).filter((d) => d.line === line && ends.has(d.to));
  const times = list.map((d) => d.time);
  const start = after(times, t.seconds - 1);
  const late =
    t.seconds < 2 * 3600 ? times.filter((s) => s >= t.seconds + DAY).map((s) => s - DAY) : [];
  return [...late, ...times.slice(start, start + count)].slice(0, count);
}

function byMetro(from: Spot, to: Spot, ms: number): MetroTrip | null {
  let best: MetroTrip | null = null;
  const t = cityTime(ms);
  for (const a of near(from, 3)) {
    for (const b of near(to, 3)) {
      if (a.station.id === b.station.id) continue;
      const route = metroRoute(a.station.id, b.station.id);
      if (!route) continue;
      const ready = t.seconds + walkMinutes(a.walk || 1) * 60 * Number(a.walk > 0) + ENTER;
      const first = route.legs[0]!;
      const leaves =
        nextTrain(
          first.line,
          first.stops[0]!,
          first.stops.at(-1)!,
          ms + (ready - t.seconds) * 1000,
        )[0] ?? null;
      const wait = leaves === null ? 0 : (leaves - ready + DAY) % DAY;
      const seconds = ready - t.seconds + wait + route.seconds;
      const minutes = Math.round(seconds / 60) + (b.walk > 0 ? walkMinutes(b.walk) : 0);
      const trip: MetroTrip = {
        from: a.station,
        to: b.station,
        walk: [a.walk, b.walk],
        legs: route.legs,
        fare: fare(a.station.id, b.station.id),
        leaves,
        minutes,
      };
      // A long walk is worth avoiding even when it saves a minute.
      const score = (x: MetroTrip) =>
        x.minutes + (x.walk[0] + x.walk[1]) / 250 + (x.leaves === null ? 1000 : 0);
      if (!best || score(trip) < score(best)) best = trip;
    }
  }
  return best;
}

/** Every way to get from one place to another, for a moment in time. Road and walking times are estimates. */
export function planTrip(from: Spot, to: Spot, ms: number, roadMetres?: number): Trip {
  const t = cityTime(ms);
  const straight = metresBetween(from.at, to.at);
  const metres = Math.round(roadMetres ?? straight * ROAD_FACTOR);
  const weekend = t.weekday === 0 || t.weekday === 6;
  const drive = roadMinutes(metres, t.seconds, weekend);
  const metro = byMetro(from, to, ms);
  const onFoot = walkMinutes(walkMetres(straight));
  // When both ends share a station, or the walk to and from the trains is longer than the trip, the metro is no help.
  const useful =
    metro &&
    metro.walk[0] + metro.walk[1] < Math.max(6000, straight) &&
    metro.walk[0] + metro.walk[1] < walkMetres(straight) * 1.2
      ? metro
      : null;
  return {
    metres,
    metro: useful,
    auto: { minutes: drive + 3, fare: autoFare(metres, t.seconds) },
    car: { minutes: drive },
    walk: { minutes: onFoot },
  };
}

export const kmText = (metres: number) =>
  metres < 950
    ? `${Math.round(metres / 10) * 10} m`
    : `${(metres / 1000).toFixed(metres < 9950 ? 1 : 0)} km`;
export const minutesText = (m: number) =>
  m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`;
