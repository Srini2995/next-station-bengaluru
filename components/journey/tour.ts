import type { City, Led, Puppet } from '@/engine/city';
import { flight, lerp, settle, type Shot } from '@/engine/shot';
import { Path, smooth } from '@/engine/track';
import { DAY } from '@/lib/clock';
import type { LineId } from '@/lib/metro';
import type { SceneId } from '@/content/journey';

const HOUR = 3600;

interface Scene {
  id: SceneId;
  /** Clock at the start and at the end, in hours. */
  time: [number, number] | 'now';
  shot: (t: number) => Shot;
  puppet?: (t: number) => Puppet | null;
  buses?: (t: number) => number;
  /** Where the camera will be, so that the city there is ready in time. */
  at: { x: number; z: number };
}

/** Where the reader is: inside a scene, or on the way from one to the next. */
export interface Spot {
  i: number;
  /** 0 to 1 through the scene. */
  t: number;
  /** 0 in the scene, up to 1 on arrival at the next one. */
  way: number;
}

const mix = (a: Shot, b: Shot, t: number): Shot => ({
  x: lerp(a.x, b.x, t),
  z: lerp(a.z, b.z, t),
  up: lerp(a.up, b.up, t),
  distance: Math.exp(lerp(Math.log(a.distance), Math.log(b.distance), t)),
  turn: lerp(a.turn, b.turn, t),
  tilt: lerp(a.tilt, b.tilt, t),
});

/** Through a list of shots at even steps. */
const through =
  (...shots: Shot[]) =>
  (t: number) => {
    const k = Math.min(shots.length - 1.0001, Math.max(0, t) * (shots.length - 1));
    const i = Math.floor(k);
    return mix(shots[i]!, shots[i + 1]!, settle(k - i));
  };

/** In a stop with two cards, the second one takes over at the middle. The camera changes its subject there too. */
export function makeTour(city: City, tall: boolean) {
  const far = tall ? 1.28 : 1;
  const wide = (s: Shot): Shot => ({ ...s, distance: s.distance * far });

  const follow = (p: Puppet, side: number, near: number, tilt: number, eye = 2.5): Shot => {
    const pose = city.puppetPose(p);
    const heading = (Math.atan2(pose.dx, -pose.dz) * 180) / Math.PI;
    const rail = pose.y - city.terrain.height(pose.x, pose.z);
    const up = rail + eye;
    if (pose.underground)
      return { x: pose.x, z: pose.z, up: rail + 2.5, distance: 15, turn: heading + 9, tilt: 4 };
    return { x: pose.x, z: pose.z, up, distance: near * far, turn: heading + side, tilt };
  };

  /** A train that eases into every station on the way. */
  const train = (line: LineId, ids: string[], dir: 1 | -1) => {
    const stops = ids.map((id) => city.metro.metreOf(line, id));
    return (t: number): Puppet => {
      const k = Math.min(stops.length - 1.0001, Math.max(0, t) * (stops.length - 1));
      const i = Math.floor(k);
      return {
        kind: 'metro',
        line,
        metre: lerp(stops[i]!, stops[i + 1]!, settle(k - i) * 0.5 + (k - i) * 0.5),
        dir,
      };
    };
  };

  let road: Path | null = null;
  const drive = (t: number): Puppet => {
    if (!road) {
      const way = city.roads.drive({ x: 560, z: -9100 }, { x: -180, z: -2500 });
      road = new Path(
        smooth(
          [
            ...(way?.points ?? [
              { x: 0, y: 900, z: 0 },
              { x: 10, y: 900, z: 0 },
            ]),
          ],
          7,
          3,
        ),
      );
    }
    return { kind: 'car', path: road, metre: 20 + (road.length - 40) * t };
  };
  const purple = train('purple', ['VDSA', 'CBPK', 'MAGR', 'TTY'], 1);
  const green = train('green', ['CKPE', 'KRMT', 'NLC', 'LBGH'], 1);
  const yellow = train('yellow', ['SBJT', 'HSRL', 'OFDC'], 1);

  const home: Shot = { x: 240, z: 420, up: 40, distance: 1750, turn: -26, tilt: 8 };
  const palace = wide({ x: 133, z: -2085, up: 12, distance: 210, turn: 318, tilt: 13 });

  const scenes: Scene[] = [
    {
      id: 'arrival',
      time: 'now',
      at: home,
      shot: () => wide({ ...home, turn: home.turn + performance.now() * 0.00035 }),
    },
    {
      id: 'nandi',
      time: [6.84, 7.2],
      at: { x: 10_111, z: -43_017 },
      shot: through(
        wide({ x: 10_111, z: -43_017, up: 20, distance: 900, turn: 112, tilt: 7 }),
        wide({ x: 10_111, z: -43_017, up: 20, distance: 1700, turn: 72, tilt: 13 }),
      ),
    },
    {
      id: 'hebbal',
      time: [8.1, 8.5],
      at: { x: 300, z: -7600 },
      puppet: (t) => drive(Math.min(1, t / 0.6)),
      shot: (t) => {
        const car = follow(drive(Math.min(1, t / 0.6)), 15, 40, 13, 5.5);
        return t < 0.44
          ? car
          : mix(
              car,
              { ...palace, turn: palace.turn - 360 * Math.round((palace.turn - car.turn) / 360) },
              settle(Math.min(1, (t - 0.44) / 0.18)),
            );
      },
    },
    {
      id: 'vidhana',
      time: [9, 9.1],
      at: { x: 1, z: -1 },
      shot: through(
        wide({ x: 6, z: 4, up: 20, distance: 290, turn: -62, tilt: 15 }),
        wide({ x: 6, z: 4, up: 14, distance: 240, turn: -42, tilt: 11 }),
      ),
    },
    {
      id: 'purple',
      time: [9.15, 9.35],
      at: { x: 1700, z: 400 },
      puppet: purple,
      shot: (t) => follow(purple(t), 36, 120, 14, 6),
    },
    {
      id: 'market',
      time: [11.5, 12.2],
      at: { x: -1566, z: 1548 },
      puppet: (t) => (t > 0.5 ? green((t - 0.5) / 0.5) : null),
      shot: (t) => {
        const market = wide({
          x: -1566,
          z: 1548,
          up: 6,
          distance: 215,
          turn: 338 + t * 50,
          tilt: 22,
        });
        const ride = follow(green(Math.max(0, (t - 0.5) / 0.5)), 38, 120, 14, 6);
        return t < 0.46 ? market : flight(market, ride, Math.min(1, (t - 0.46) / 0.13));
      },
    },
    {
      id: 'lalbagh',
      time: [16.4, 17.2],
      at: { x: -434, z: 3308 },
      shot: through(
        wide({ x: -434, z: 3308, up: 6, distance: 190, turn: 52, tilt: 17 }),
        wide({ x: -434, z: 3308, up: 6, distance: 210, turn: 65, tilt: 18 }),
        wide({ x: -434, z: 3308, up: 6, distance: 230, turn: 78, tilt: 19 }),
        wide({ x: -141, z: 3441, up: 6, distance: 74, turn: 384, tilt: 12 }),
        wide({ x: -141, z: 3441, up: 6, distance: 88, turn: 396, tilt: 13 }),
        wide({ x: 300, z: 0, up: 0, distance: 10_500, turn: 360, tilt: 48 }),
      ),
    },
    {
      id: 'lakes',
      time: [17.3, 17.75],
      at: { x: 3102, z: -299 },
      shot: through(
        wide({ x: 3080, z: -260, up: 0, distance: 760, turn: 272, tilt: 11 }),
        wide({ x: 3080, z: -260, up: 0, distance: 1250, turn: 246, tilt: 16 }),
      ),
    },
    {
      id: 'buses',
      time: [18.5, 18.9],
      at: { x: 0, z: 1800 },
      buses: (t) => settle(Math.min(1, t * 2.6)) * (1 - settle(Math.max(0, t - 0.9) * 10) * 0.6),
      shot: through(
        wide({ x: 300, z: 1600, up: 0, distance: 24_000, turn: 354, tilt: 62 }),
        wide({ x: 300, z: 1200, up: 0, distance: 17_000, turn: 366, tilt: 50 }),
      ),
    },
    {
      id: 'yellow',
      time: [19.3, 19.45],
      at: { x: 5400, z: 8200 },
      puppet: yellow,
      shot: (t) => follow(yellow(t), 34, 126, 13, 6),
    },
    {
      id: 'night',
      time: [20.2, 20.6],
      at: { x: 0, z: 400 },
      shot: through(
        wide({ x: 20, z: 20, up: 20, distance: 330, turn: -56, tilt: 11 }),
        wide({ x: 300, z: 700, up: 0, distance: 3600, turn: -10, tilt: 22 }),
      ),
    },
  ];

  const time = (s: Scene, t: number, live: number) =>
    s.time === 'now' ? live : lerp(s.time[0], s.time[1], t) * HOUR;

  /** The camera, the clock and the vehicle for one place in the story. `live` is the real time in seconds. */
  const at = (spot: Spot, live: number): Led & { seconds: number } => {
    const here = scenes[spot.i]!;
    const next = scenes[Math.min(scenes.length - 1, spot.i + 1)]!;
    if (spot.way <= 0)
      return {
        shot: here.shot(spot.t),
        seconds: time(here, spot.t, live),
        puppet: here.puppet?.(spot.t) ?? null,
        buses: here.buses?.(spot.t) ?? 0,
      };
    const shot = flight(here.shot(1), next.shot(0), spot.way);
    const from = time(here, 1, live);
    let to = time(next, 0, live);
    // From tonight to tomorrow's sunrise.
    if (to < from) to += DAY;
    const puppet = spot.way < 0.5 ? here.puppet?.(1) : next.puppet?.(0);
    return {
      shot,
      seconds: lerp(from, to, settle(spot.way)),
      puppet: puppet ?? null,
      buses: (here.buses?.(1) ?? 0) * (1 - spot.way) + (next.buses?.(0) ?? 0) * spot.way,
    };
  };

  return { scenes, at };
}
