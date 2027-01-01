import { lineById, lines, patterns, stationIndex, stations, type LineId } from './metro';

export interface Leg {
  line: LineId;
  /** Station ids, from where you get on to where you get off. */
  stops: string[];
  seconds: number;
}

export interface MetroRoute {
  legs: Leg[];
  /** Riding, plus waiting and walking at each change. */
  seconds: number;
}

/** Walking between platforms and waiting for the next train. */
const CHANGE = 6 * 60;

interface Edge {
  to: number;
  line: LineId;
  seconds: number;
}

const graph: Edge[][] = stations.map(() => []);
for (const line of lines) {
  const full = patterns.filter(
    (p) => p.line === line.id && p.stops.length === line.stations.length,
  );
  for (const p of full) {
    for (let i = 0; i + 1 < p.stops.length; i += 1) {
      graph[p.stops[i]!]!.push({
        to: p.stops[i + 1]!,
        line: line.id,
        seconds: p.arr[i + 1]! - p.dep[i]! + 25,
      });
    }
  }
}

/** The quickest way by metro. Changing trains costs six minutes, so it avoids needless changes. */
export function metroRoute(from: string, to: string): MetroRoute | null {
  const a = stationIndex.get(from);
  const b = stationIndex.get(to);
  if (a === undefined || b === undefined || a === b) return null;
  // A state is a station plus the line you are on.
  const ids = lines.map(({ id }) => id);
  const key = (station: number, line: LineId) => station * ids.length + ids.indexOf(line);
  const best = new Map<number, number>();
  const back = new Map<number, number>();
  const open: [cost: number, state: number][] = [];
  for (const line of stations[a]!.lines) {
    best.set(key(a, line), 0);
    open.push([0, key(a, line)]);
  }
  while (open.length > 0) {
    open.sort((p, q) => q[0] - p[0]);
    const [cost, state] = open.pop()!;
    if (cost > best.get(state)!) continue;
    const station = Math.floor(state / ids.length);
    const line = ids[state % ids.length]!;
    if (station === b) {
      const path: number[] = [state];
      while (back.has(path[0]!)) path.unshift(back.get(path[0]!)!);
      const legs: Leg[] = [];
      for (const s of path) {
        const id = stations[Math.floor(s / ids.length)]!.id;
        const on = ids[s % ids.length]!;
        const leg = legs.at(-1);
        if (leg?.line === on) leg.stops.push(id);
        else legs.push({ line: on, stops: [id], seconds: 0 });
      }
      const real = legs.filter((leg) => leg.stops.length > 1);
      for (const leg of real) leg.seconds = rideSeconds(leg);
      return { legs: real, seconds: cost };
    }
    const visit = (next: number, extra: number) => {
      const total = cost + extra;
      if (total < (best.get(next) ?? Infinity)) {
        best.set(next, total);
        back.set(next, state);
        open.push([total, next]);
      }
    };
    for (const edge of graph[station]!)
      if (edge.line === line) visit(key(edge.to, line), edge.seconds);
    for (const other of stations[station]!.lines)
      if (other !== line) visit(key(station, other), CHANGE);
  }
  return null;
}

function rideSeconds(leg: Leg) {
  let sum = 0;
  for (let i = 0; i + 1 < leg.stops.length; i += 1) {
    const to = stationIndex.get(leg.stops[i + 1]!)!;
    sum += graph[stationIndex.get(leg.stops[i]!)!]!.find(
      (e) => e.to === to && e.line === leg.line,
    )!.seconds;
  }
  return sum;
}

export const lineName = (id: LineId) => lineById.get(id)!.name;
