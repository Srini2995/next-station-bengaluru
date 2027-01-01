import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Group,
  Mesh,
  ShaderMaterial,
  Sphere,
  Vector3,
} from 'three';
import runways from '@/content/runways.json';
import { load, undelta } from './data';
import { env, LIGHT } from './env';
import { NUDGE } from './land';
import type { Terrain } from './terrain';

export interface Point {
  x: number;
  y: number;
  z: number;
}

/** motorway, trunk, primary, secondary, tertiary, then the slip roads of each. */
const HALF = [5.2, 5, 4.4, 3.8, 3.2, 3, 3, 2.9, 2.7, 2.5] as const;
/** How fast traffic can move on each, in km/h. Only used to choose a way, not to promise a time. */
const SPEED = [60, 42, 32, 27, 22, 30, 26, 22, 20, 18] as const;
const BRIDGE = 7.2;

interface Stretch {
  a: number;
  b: number;
  kind: number;
  oneway: boolean;
  half: number;
  name: string;
  metres: number;
  points: Point[];
}

/** The closest point on the middle of a road, and the way the road runs there. */
export interface Surface extends Point {
  dx: number;
  dy: number;
  dz: number;
  /** Metres from the middle, and half the width. */
  off: number;
  half: number;
  name: string;
}

export interface Drive {
  points: Point[];
  metres: number;
  names: string[];
}

interface Ribbon {
  points: readonly Point[];
  half: number;
  kind: number;
}

/** Kinds above 9: 10 a small street, 11 a railway track, 12 a runway, 13 a bus route. */
function ribbons(list: readonly Ribbon[], material: ShaderMaterial, order: number, size = 6000) {
  const group = new Group();
  const cells = new Map<string, Ribbon[]>();
  for (const r of list) {
    const key = `${Math.floor(r.points[0]!.x / size)},${Math.floor(r.points[0]!.z / size)}`;
    const cell = cells.get(key);
    if (cell) cell.push(r);
    else cells.set(key, [r]);
  }
  for (const cell of cells.values()) {
    let n = 0;
    for (const r of cell) n += r.points.length;
    const ox = Math.round(cell[0]!.points[0]!.x);
    const oz = Math.round(cell[0]!.points[0]!.z);
    const position = new Float32Array(n * 6);
    const side = new Float32Array(n * 8);
    const info = new Float32Array(n * 4);
    const index = new Uint32Array((n - cell.length) * 6);
    let [v, t] = [0, 0];
    for (const { points, half, kind } of cell) {
      let along = 0;
      for (let i = 0; i < points.length; i += 1) {
        const p = points[i]!;
        const q = points[Math.min(points.length - 1, i + 1)]!;
        const o = points[Math.max(0, i - 1)]!;
        let [ax, az, bx, bz] = [p.x - o.x, p.z - o.z, q.x - p.x, q.z - p.z];
        const la = Math.hypot(ax, az);
        const lb = Math.hypot(bx, bz);
        if (la > 0) [ax, az] = [ax / la, az / la];
        if (lb > 0) [bx, bz] = [bx / lb, bz / lb];
        if (la === 0) [ax, az] = [bx, bz];
        if (lb === 0) [bx, bz] = [ax, az];
        let [tx, tz] = [ax + bx, az + bz];
        const lt = Math.hypot(tx, tz) || 1;
        [tx, tz] = [tx / lt, tz / lt];
        // Wider at a bend, so the road keeps its width, but never a long spike.
        const k = Math.min(1.8, 1 / Math.max(0.35, tx * ax + tz * az));
        along += la;
        for (const s of [-1, 1]) {
          // The ends reach a little further, to close the gaps where roads meet.
          const end = i === 0 ? -half * 0.7 : i === points.length - 1 ? half * 0.7 : 0;
          position.set([p.x - ox + tx * end, p.y, p.z - oz + tz * end], v * 3);
          side.set([-tz * k, tx * k, s, half], v * 4);
          info.set([along, kind], v * 2);
          v += 1;
        }
        if (i > 0) {
          index.set([v - 4, v - 3, v - 2, v - 2, v - 3, v - 1], t);
          t += 6;
        }
      }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(position, 3));
    g.setAttribute('aSide', new BufferAttribute(side, 4));
    g.setAttribute('aInfo', new BufferAttribute(info, 2));
    g.setIndex(new BufferAttribute(index, 1));
    g.computeBoundingSphere();
    g.boundingSphere = new Sphere(
      g.boundingSphere?.center ?? new Vector3(),
      (g.boundingSphere?.radius ?? 0) + 40,
    );
    const mesh = new Mesh(g, material);
    mesh.position.set(ox, 0, oz);
    mesh.renderOrder = order;
    group.add(mesh);
  }
  return group;
}

const vertexShader = /* glsl */ `
  ${NUDGE}
  attribute vec4 aSide; attribute vec2 aInfo;
  uniform float uPixels, uThin;
  varying vec3 vW; varying vec2 vUv; varying float vKind, vHalf, vCover;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.);
    float deep = max(-(viewMatrix * w).z, 1.);
    // A road never gets thinner than a line. It fades instead, which looks the same and doesn't flicker.
    float least = uThin * deep / uPixels;
    float half_ = max(aSide.w, least);
    vCover = min(1., aSide.w / least);
    w.xz += aSide.xy * aSide.z * half_;
    vW = w.xyz; vKind = aInfo.y; vHalf = half_; vUv = vec2(aInfo.x, aSide.z * half_);
    gl_Position = nudge(projectionMatrix * viewMatrix * w, 3. + (aInfo.y > 9.5 ? 0. : 1.) + LIFT);
  }`;

export class Roads {
  readonly group = new Group();
  readonly stretches: Stretch[] = [];
  private readonly out: number[][] = [];
  private readonly nx: Int32Array;
  private readonly nz: Int32Array;

  private constructor(nx: Int32Array, nz: Int32Array) {
    this.nx = nx;
    this.nz = nz;
  }

  static async load(terrain: Terrain, signal: AbortSignal) {
    const [main, small] = await Promise.all([
      load<{ names: string[] }>('roads.bin', signal),
      load('lines.bin', signal),
    ]);
    const A = main.arrays;
    const roads = new Roads(undelta(A.nx as Int32Array), undelta(A.nz as Int32Array));
    const count = roads.nx.length;
    const a = undelta(A.a as Int32Array);
    const [b, kinds, flags, lanes, inner, names, px, pz] = [
      A.b!,
      A.c!,
      A.f!,
      A.l!,
      A.k!,
      A.n!,
      A.px!,
      A.pz!,
    ];
    // A junction is up in the air only when every road that meets there is a bridge.
    const lowest = new Uint8Array(count).fill(9);
    for (let i = 0; i < a.length; i += 1) {
      const up = flags[i]! & 2 ? Math.max(1, flags[i]! >> 3) : 0;
      for (const node of [a[i]!, a[i]! + b[i]!]) lowest[node] = Math.min(lowest[node]!, up);
    }
    for (let i = 0; i < count; i += 1) roads.out.push([]);
    let at = 0;
    for (let i = 0; i < a.length; i += 1) {
      const from = a[i]!;
      const to = from + b[i]!;
      const kind = kinds[i]!;
      const bridge = (flags[i]! & 2) !== 0;
      const oneway = (flags[i]! & 1) !== 0;
      const flat: [number, number][] = [[roads.nx[from]! / 2, roads.nz[from]! / 2]];
      let [x, z] = [roads.nx[from]!, roads.nz[from]!];
      for (let k = 0; k < inner[i]!; k += 1, at += 1) {
        x += px[at]!;
        z += pz[at]!;
        flat.push([x / 2, z / 2]);
      }
      flat.push([roads.nx[to]! / 2, roads.nz[to]! / 2]);
      // More points on long straights, so that the road follows the ground.
      const points: [number, number][] = [flat[0]!];
      for (let k = 1; k < flat.length; k += 1) {
        const [p, q] = [flat[k - 1]!, flat[k]!];
        const n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 90);
        for (let s = 1; s <= n; s += 1)
          points.push([p[0] + ((q[0] - p[0]) * s) / n, p[1] + ((q[1] - p[1]) * s) / n]);
      }
      const lengths = [0];
      for (let k = 1; k < points.length; k += 1)
        lengths.push(
          lengths[k - 1]! +
            Math.hypot(points[k]![0] - points[k - 1]![0], points[k]![1] - points[k - 1]![1]),
        );
      const metres = lengths.at(-1)!;
      const level = Math.max(1, flags[i]! >> 3) * BRIDGE;
      const [up, down] = [lowest[from]! * BRIDGE, lowest[to]! * BRIDGE];
      const full = points.map(([gx, gz], k) => {
        let y = terrain.height(gx, gz) + 0.25;
        if (bridge) {
          const s = lengths[k]!;
          const ramp = Math.min(metres / 2, 130) || 1;
          const rise = (v: number) => v * v * (3 - 2 * v);
          const left = up + (level - up) * rise(Math.min(1, s / ramp));
          const right = down + (level - down) * rise(Math.min(1, (metres - s) / ramp));
          y += Math.min(left, right);
        }
        return { x: gx, y, z: gz };
      });
      const wide = Math.max(HALF[kind]!, (lanes[i]! * 3.3) / 2);
      const stretch: Stretch = {
        a: from,
        b: to,
        kind,
        oneway,
        half: lanes[i]! > 0 ? wide : oneway ? HALF[kind]! : HALF[kind]! * 1.25,
        name: main.meta.names[names[i]!] ?? '',
        metres,
        points: full,
      };
      // Roads in tunnels are left out of the picture but kept for finding the way.
      roads.out[from]!.push(roads.stretches.length);
      if (!oneway) roads.out[to]!.push(roads.stretches.length);
      roads.stretches.push(stretch);
    }
    roads.draw(terrain, small.arrays);
    return roads;
  }

  private draw(terrain: Terrain, small: Record<string, ArrayLike<number>>) {
    const material = new ShaderMaterial({
      uniforms: { ...env, uThin: { value: 0.75 } },
      defines: { LIFT: '0.' },
      side: DoubleSide,
      transparent: true,
      depthWrite: false,
      vertexShader,
      fragmentShader: /* glsl */ `
        ${LIGHT}
        varying vec3 vW; varying vec2 vUv; varying float vKind, vHalf, vCover;
        void main() {
          float far = distance(vW, cameraPosition);
          float near = smoothstep(900., 260., far);
          float n = noise2(vW.xz * .5) * .5 + noise2(vW.xz * 2.3) * .5;
          bool rail = vKind > 10.5 && vKind < 11.5;
          bool runway = vKind > 11.5;
          bool street = vKind > 9.5 && vKind < 10.5;
          vec3 c = street ? vec3(.33, .315, .30) : vec3(.20, .205, .215);
          if (runway) c = vec3(.20, .192, .18);
          if (rail) c = vec3(.30, .25, .22);
          c *= (.9 + n * .2) * mix(1., grit(vW.xz * 1.3, far), .38);
          float w = fwidth(vUv.y);
          float edge = smoothstep(vHalf, vHalf - max(w * 1.5, .15), abs(vUv.y));
          if (!street && !rail) {
            float centre = smoothstep(.12 + w, .1, abs(vUv.y)) * step(.45, fract(vUv.x / 9.));
            float kerb = smoothstep(.1 + w, .08, abs(abs(vUv.y) - vHalf + .35));
            if (runway) { centre = smoothstep(.9 + w, .9, abs(vUv.y)) * step(.4, fract(vUv.x / 60.)); kerb = smoothstep(.6 + w, .5, abs(abs(vUv.y) - vHalf + 2.)); }
            c = mix(c, vec3(.78, .76, .68), max(centre, kerb * .7) * near);
          }
          if (rail) {
            float r = smoothstep(.09 + w, .07, abs(abs(vUv.y) - .84));
            float tie = step(.55, fract(vUv.x / .65)) * step(abs(vUv.y), 1.35);
            c = mix(c, vec3(.17, .13, .11), tie * near * .7);
            c = mix(c, vec3(.62, .6, .58), r * near);
          }
          // From high up a road is a thin line, so it is drawn darker to stay readable.
          if (!rail && !runway) c *= mix(1., .5, smoothstep(1200., 5000., far));
          c *= 1. - .42 * uRain;
          c = lit(c, vec3(0, 1, 0), vW, 1.);
          // Wet roads shine.
          if (uRain > .01) {
            vec3 v = normalize(cameraPosition - vW);
            float ripple = noise2(vW.xz * 1.3 + uTime) * .25;
            c = mix(c, mix(uHaze, uZenith, clamp(v.y + ripple, 0., 1.)), uRain * (.06 + .6 * pow(1. - max(v.y, 0.), 4.)) * (.7 + ripple));
          }
          // Street lamps: pools of light close by, glowing lines from far away.
          if (uNight > .01 && !rail) {
            float big = street ? .35 : vKind < 3.5 ? 1. : .62;
            float pool = pow(.5 + .5 * cos(vUv.x / 28. * 6.2832), 3.);
            vec3 lamp = mix(vec3(1., .53, .2), vec3(1., .78, .5), step(.5, hash1(floor(vKind + .5) + 3.)));
            c += lamp * uNight * big * mix(mix(.42, .9, smoothstep(600., 5000., far)), mix(.14, .6, pool), near);
          }
          gl_FragColor = vec4(air(c, vW), edge * mix(vCover, 1., .25) * (street ? smoothstep(5200., 2600., far) : 1.));
        }`,
    });
    const list: Ribbon[] = this.stretches.map(({ points, half, kind }) => ({ points, half, kind }));
    const lines = (
      xs: ArrayLike<number>,
      zs: ArrayLike<number>,
      sizes: ArrayLike<number>,
      half: number,
      kind: number,
    ) => {
      const [X, Z] = [undelta(Int32Array.from(xs)), undelta(Int32Array.from(zs))];
      let k = 0;
      for (let i = 0; i < sizes.length; i += 1) {
        const points: Point[] = [];
        for (let j = 0; j < sizes[i]!; j += 1, k += 1) {
          const [x, z] = [X[k]! / 2, Z[k]! / 2];
          points.push({ x, y: terrain.height(x, z) + 0.15, z });
        }
        if (points.length > 1) list.push({ points, half, kind });
      }
    };
    lines(small.sx!, small.sz!, small.sn!, 2.6, 10);
    lines(small.rx!, small.rz!, small.rn!, 1.9, 11);
    for (const [x0, z0, x1, z1, half] of runways as [number, number, number, number, number?][]) {
      const points = Array.from({ length: 21 }, (_, i) => {
        const [x, z] = [x0 + ((x1 - x0) * i) / 20, z0 + ((z1 - z0) * i) / 20];
        return { x, y: terrain.height(x, z) + 0.3, z };
      });
      list.push({
        points,
        half: half ?? (Math.hypot(x1 - x0, z1 - z0) > 2500 ? 26 : 13),
        kind: 12,
      });
    }
    this.group.add(ribbons(list, material, 3));
  }

  private grid: Map<string, [stretch: number, part: number][]> | null = null;

  /** The road under a point, or the closest one within reach. `y` keeps a car on its own level of a flyover. */
  surface(x: number, z: number, y: number): Surface | null {
    const size = 60;
    if (!this.grid) {
      this.grid = new Map();
      for (const [i, s] of this.stretches.entries())
        for (let k = 0; k + 1 < s.points.length; k += 1) {
          const [p, q] = [s.points[k]!, s.points[k + 1]!];
          const n = Math.ceil(Math.hypot(q.x - p.x, q.z - p.z) / 30) || 1;
          let last = '';
          for (let j = 0; j <= n; j += 1) {
            const key = `${Math.floor((p.x + ((q.x - p.x) * j) / n) / size)},${Math.floor((p.z + ((q.z - p.z) * j) / n) / size)}`;
            if (key === last) continue;
            last = key;
            const cell = this.grid.get(key);
            if (cell) cell.push([i, k]);
            else this.grid.set(key, [[i, k]]);
          }
        }
    }
    let best: Surface | null = null;
    let score = Infinity;
    const [cx, cz] = [Math.floor(x / size), Math.floor(z / size)];
    for (let i = cx - 1; i <= cx + 1; i += 1)
      for (let j = cz - 1; j <= cz + 1; j += 1)
        for (const [n, k] of this.grid.get(`${i},${j}`) ?? []) {
          const s = this.stretches[n]!;
          const [p, q] = [s.points[k]!, s.points[k + 1]!];
          const [dx, dz] = [q.x - p.x, q.z - p.z];
          const l = Math.hypot(dx, dz) || 1;
          const t = Math.min(1, Math.max(0, ((x - p.x) * dx + (z - p.z) * dz) / (l * l)));
          const [px, pz, py] = [p.x + dx * t, p.z + dz * t, p.y + (q.y - p.y) * t];
          const off = Math.hypot(x - px, z - pz);
          const rank = Math.max(0, off - s.half + 1) + off * 0.02 + Math.abs(py - y) * 2;
          if (rank < score) {
            score = rank;
            best = {
              x: px,
              y: py,
              z: pz,
              dx: dx / l,
              dz: dz / l,
              dy: (q.y - p.y) / l,
              off,
              half: s.half,
              name: s.name,
            };
          }
        }
    return best;
  }

  /** The junction closest to a place, leaving out dead slip roads. */
  nearest(x: number, z: number) {
    let [best, d] = [-1, Infinity];
    for (let i = 0; i < this.nx.length; i += 1) {
      const e = (this.nx[i]! / 2 - x) ** 2 + (this.nz[i]! / 2 - z) ** 2;
      if (e < d && this.out[i]!.length > 0) [best, d] = [i, e];
    }
    return best;
  }

  /** The quickest drive between two places on real roads, keeping to one-way streets. */
  drive(from: { x: number; z: number }, to: { x: number; z: number }): Drive | null {
    const start = this.nearest(from.x, from.z);
    const goal = this.nearest(to.x, to.z);
    if (start < 0 || goal < 0 || start === goal) return null;
    const n = this.nx.length;
    const cost = new Float32Array(n).fill(Infinity);
    const via = new Int32Array(n).fill(-1);
    const done = new Uint8Array(n);
    const guess = (i: number) =>
      Math.hypot(this.nx[i]! - this.nx[goal]!, this.nz[i]! - this.nz[goal]!) / 2 / (60 / 3.6);
    const heap: [number, number][] = [[guess(start), start]];
    cost[start] = 0;
    const push = (item: [number, number]) => {
      let i = heap.push(item) - 1;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (heap[p]![0] <= item[0]) break;
        heap[i] = heap[p]!;
        i = p;
      }
      heap[i] = item;
    };
    const pop = () => {
      const top = heap[0]!;
      const last = heap.pop()!;
      if (heap.length > 0) {
        let i = 0;
        for (;;) {
          let c = i * 2 + 1;
          if (c >= heap.length) break;
          if (c + 1 < heap.length && heap[c + 1]![0] < heap[c]![0]) c += 1;
          if (heap[c]![0] >= last[0]) break;
          heap[i] = heap[c]!;
          i = c;
        }
        heap[i] = last;
      }
      return top;
    };
    while (heap.length > 0) {
      const [, i] = pop();
      if (done[i]) continue;
      if (i === goal) break;
      done[i] = 1;
      for (const s of this.out[i]!) {
        const r = this.stretches[s]!;
        const j = r.a === i ? r.b : r.a;
        // A few seconds for every crossing.
        const c = cost[i]! + r.metres / (SPEED[r.kind]! / 3.6) + 2.5;
        if (c < cost[j]!) {
          cost[j] = c;
          via[j] = s;
          push([c + guess(j), j]);
        }
      }
    }
    if (via[goal] === -1) return null;
    const path: { s: Stretch; back: boolean }[] = [];
    for (let i = goal; i !== start;) {
      const s = this.stretches[via[i]!]!;
      const back = s.b !== i;
      path.unshift({ s, back });
      i = back ? s.b : s.a;
    }
    const points: Point[] = [];
    const names: string[] = [];
    let metres = 0;
    for (const { s, back } of path) {
      const list = back ? s.points.toReversed() : s.points;
      points.push(...(points.length > 0 ? list.slice(1) : list));
      metres += s.metres;
      if (s.name && names.at(-1) !== s.name) names.push(s.name);
    }
    return { points, metres, names };
  }
}

export { ribbons, vertexShader as ribbonVertex };
