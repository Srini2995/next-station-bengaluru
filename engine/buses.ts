import {
  Color,
  DoubleSide,
  DynamicDrawUsage,
  Group,
  InstancedMesh,
  Matrix4,
  Quaternion,
  ShaderMaterial,
  Vector3,
  type Camera,
} from 'three';
import { DAY, type CityTime } from '@/lib/clock';
import { load, undelta } from './data';
import { env, LIGHT } from './env';
import { ribbons, ribbonVertex, type Point } from './roads';
import { LINE, paintMaterial, Solid, solidShadow } from './solid';
import type { Terrain } from './terrain';
import { bus } from './vehicles';
import { farBus } from './vehicles-far';

interface Chain {
  /** x and z, one after the other. */
  xz: Float32Array;
  at: Float32Array;
  trips: number;
}

interface Running {
  route: number;
  /** Seconds after midnight. */
  start: number;
  seconds: number;
  path: RoutePath;
  hint: number;
}

interface RoutePath {
  xz: Float32Array;
  at: Float32Array;
  length: number;
}

export interface BusRide {
  label: string;
  to: string;
  metre: number;
  length: number;
  /** How long the whole trip takes. */
  seconds: number;
}

const NEAR = 260;
const CLOSE = 40;
const up = new Vector3(0, 1, 0);

/** Every BMTC route, and every bus that the timetable has on the road at this minute. */
export class Buses {
  readonly group = new Group();
  private readonly chains: Chain[] = [];
  private readonly outs: number[][] = [];
  private readonly ends: [number, number][] = [];
  private readonly paths = new Map<number, RoutePath>();
  private labels: string[] = [];
  private heads: string[] = [];
  private headOf: ArrayLike<number> = [];
  private firsts: ArrayLike<number> = [];
  private turns: ArrayLike<number> = [];
  private turnAt: Uint32Array = new Uint32Array();
  private trips = {
    start: new Uint16Array(),
    minutes: new Uint16Array(),
    days: new Uint8Array(),
    route: new Uint16Array(),
  };
  private running: Running[] = [];
  private minute = -1;
  private readonly close: InstancedMesh;
  private readonly models: InstancedMesh;
  private readonly roll = { value: 0 };
  private readonly dots: InstancedMesh;
  private readonly glow = { value: 0 };
  /** 0 hides the route lines, 1 lights up the whole network. */
  show = 0;
  /** Draw buses only while someone looks at them. */
  active = false;

  private constructor(private readonly terrain: Terrain) {
    const material = paintMaterial(this.roll);
    this.close = new InstancedMesh(bus(), material, CLOSE);
    this.models = new InstancedMesh(farBus(), material, NEAR);
    for (const m of [this.close, this.models]) {
      m.setColorAt(0, new Color());
      m.userData.shadow = solidShadow;
    }
    this.dots = new InstancedMesh(
      new Solid().ink(LINE).box(0, 0, 0, 1, 1, 1).geometry(),
      new ShaderMaterial({
        uniforms: env,
        transparent: true,
        depthWrite: false,
        vertexShader: /* glsl */ `
          uniform float uPixels; varying vec3 vW; varying vec3 vC;
          void main() {
            vec3 o = vec3(instanceMatrix[3]);
            float deep = max(-(viewMatrix * vec4(o, 1.)).z, 1.);
            // Never smaller than a dot of two and a half pixels.
            float k = max(1., 2.6 * deep / uPixels / 4.);
            vec3 p = mat3(instanceMatrix) * (position * vec3(2.6, 3., 11.) * k);
            vW = o + p; vC = instanceColor;
            gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
            gl_Position.z -= gl_Position.w * .0016;
          }`,
        fragmentShader: `${LIGHT} varying vec3 vW; varying vec3 vC; void main() { vec3 c = pow(vC, vec3(2.2)); gl_FragColor = vec4(air(mix(c * (uSky + uSunCol * .4), c * 2.4 + .25, uNight), vW), 1.); }`,
      }),
      6000,
    );
    this.dots.setColorAt(0, new Color());
    for (const m of [this.close, this.models, this.dots]) {
      m.instanceMatrix.setUsage(DynamicDrawUsage);
      m.frustumCulled = false;
      m.count = 0;
    }
    this.dots.renderOrder = 5;
  }

  static async load(terrain: Terrain, signal: AbortSignal) {
    const [net, day] = await Promise.all([
      load<{ junctions: number }>('bus.bin', signal),
      load<{ label: string[]; heads: string[] }>('trips.bin', signal),
    ]);
    const b = new Buses(terrain);
    const N = net.arrays;
    const x = undelta(N.x as Int32Array);
    const z = undelta(N.z as Int32Array);
    const a = undelta(N.a as Int32Array);
    for (let i = 0; i < net.meta.junctions; i += 1) b.outs.push([]);
    let k = 0;
    for (let i = 0; i < a.length; i += 1) {
      const n = N.k![i]!;
      const xz = new Float32Array(n * 2);
      const at = new Float32Array(n);
      for (let j = 0; j < n; j += 1, k += 1) {
        xz[j * 2] = x[k]! / 2;
        xz[j * 2 + 1] = z[k]! / 2;
        if (j > 0)
          at[j] =
            at[j - 1]! + Math.hypot(xz[j * 2]! - xz[j * 2 - 2]!, xz[j * 2 + 1]! - xz[j * 2 - 1]!);
      }
      b.chains.push({ xz, at, trips: N.w![i]! });
      const end = a[i]! + N.b![i]!;
      b.ends.push([a[i]!, end]);
      b.outs[a[i]!]!.push(i * 2);
      b.outs[end]!.push(i * 2 + 1);
    }
    const D = day.arrays;
    b.labels = day.meta.label;
    b.heads = day.meta.heads;
    b.headOf = D.h!;
    b.firsts = D.f!;
    b.turns = D.t!;
    const routes = D.n!.length;
    b.turnAt = new Uint32Array(routes + 1);
    for (let i = 0; i < routes; i += 1) b.turnAt[i + 1] = b.turnAt[i]! + D.n![i]!;
    const total = D.s!.length;
    const [start, route] = [new Uint16Array(total), new Uint16Array(total)];
    let t = 0;
    for (let i = 0; i < routes; i += 1) {
      let m = 0;
      for (let j = 0; j < D.c![i]!; j += 1, t += 1) {
        m += D.s![t]!;
        start[t] = m;
        route[t] = i;
      }
    }
    b.trips = {
      start,
      route,
      minutes: D.d as Uint16Array<ArrayBuffer>,
      days: D.m as Uint8Array<ArrayBuffer>,
    };
    b.drawNetwork();
    b.group.add(b.close, b.models, b.dots);
    return b;
  }

  private drawNetwork() {
    const most = 1500;
    const list = this.chains.map(({ xz, trips }) => {
      const points: Point[] = [];
      for (let i = 0; i < xz.length; i += 2)
        points.push({ x: xz[i]!, y: this.terrain.height(xz[i]!, xz[i + 1]!) + 0.6, z: xz[i + 1]! });
      return {
        points,
        half: 1.5 + 7 * Math.sqrt(Math.min(1, trips / most)),
        kind: 20 + Math.min(1, trips / most),
      };
    });
    const material = new ShaderMaterial({
      uniforms: { ...env, uThin: { value: 0.8 }, uGlow2: this.glow },
      defines: { LIFT: '4.' },
      side: DoubleSide,
      transparent: true,
      depthWrite: false,
      vertexShader: ribbonVertex,
      fragmentShader: /* glsl */ `
        ${LIGHT}
        uniform float uGlow2;
        varying vec3 vW; varying vec2 vUv; varying float vKind, vHalf, vCover;
        void main() {
          float busy = clamp(vKind - 20., 0., 1.);
          float e = smoothstep(1., .1, abs(vUv.y) / vHalf);
          vec3 c = mix(vec3(.95, .33, .05), vec3(1., .80, .30), sqrt(busy));
          // Light runs along the routes.
          float run = .72 + .5 * pow(.5 + .5 * sin(vUv.x * .004 - uTime * 2.2), 6.);
          gl_FragColor = vec4(c * (.7 + 1.9 * busy) * run * 1.2, e * (.16 + .84 * sqrt(busy)) * uGlow2 * mix(vCover, 1., .2));
        }`,
    });
    const g = ribbons(list, material, 4, 9000);
    g.name = 'routes';
    this.group.add(g);
  }

  /** Follows the stored turns from junction to junction and joins the roads into one path. */
  private path(route: number): RoutePath {
    const known = this.paths.get(route);
    if (known) return known;
    const xs: number[] = [];
    let node = this.firsts[route]!;
    for (let t = this.turnAt[route]!; t < this.turnAt[route + 1]!; t += 1) {
      const code = this.outs[node]?.[this.turns[t]!];
      if (code === undefined) break;
      const c = this.chains[code >> 1]!.xz;
      const back = (code & 1) === 1;
      const n = c.length / 2;
      for (let i = xs.length > 0 ? 1 : 0; i < n; i += 1) {
        const j = back ? n - 1 - i : i;
        xs.push(c[j * 2]!, c[j * 2 + 1]!);
      }
      node = this.ends[code >> 1]![back ? 0 : 1];
    }
    const xz = Float32Array.from(xs);
    const at = new Float32Array(Math.max(1, xz.length / 2));
    for (let i = 1; i < at.length; i += 1)
      at[i] = at[i - 1]! + Math.hypot(xz[i * 2]! - xz[i * 2 - 2]!, xz[i * 2 + 1]! - xz[i * 2 - 1]!);
    const made = { xz, at, length: at.at(-1)! };
    this.paths.set(route, made);
    return made;
  }

  private plan(t: CityTime) {
    const now = t.seconds / 60;
    // The stored days start on Monday.
    const day = (t.weekday + 6) % 7;
    const { start, minutes, days, route } = this.trips;
    const old = new Map(this.running.map((r) => [r.route * 4000 + r.start / 60, r]));
    this.running = [];
    for (let i = 0; i < start.length; i += 1) {
      const s = start[i]!;
      if (s > now || s + minutes[i]! <= now || !(days[i]! & (1 << day))) continue;
      const same = old.get(route[i]! * 4000 + s);
      if (same) {
        this.running.push(same);
        continue;
      }
      const path = this.path(route[i]!);
      if (path.length > 200)
        this.running.push({
          route: route[i]!,
          start: s * 60,
          seconds: minutes[i]! * 60,
          path,
          hint: 0,
        });
    }
  }

  get count() {
    return this.running.length;
  }

  private spot(path: RoutePath, metre: number, hint: number) {
    const { at, xz } = path;
    let i = hint;
    while (i > 0 && at[i]! > metre) i -= 1;
    while (i + 2 < at.length && at[i + 1]! <= metre) i += 1;
    const span = at[i + 1]! - at[i]! || 1;
    const k = Math.min(1, Math.max(0, (metre - at[i]!) / span));
    const [dx, dz] = [
      (xz[i * 2 + 2]! - xz[i * 2]!) / span,
      (xz[i * 2 + 3]! - xz[i * 2 + 1]!) / span,
    ];
    // Two and a half metres to the left: India drives on the left.
    return {
      i,
      x: xz[i * 2]! + dx * span * k + dz * 2.5,
      z: xz[i * 2 + 1]! + dz * span * k - dx * 2.5,
      dx,
      dz,
    };
  }

  update(t: CityTime, camera: Camera) {
    this.glow.value = this.show;
    this.group.getObjectByName('routes')!.visible = this.show > 0.01;
    if (!this.active) {
      this.close.count = 0;
      this.models.count = 0;
      this.dots.count = 0;
      return;
    }
    const minute = Math.floor(t.seconds / 60) + t.day * DAY;
    if (minute !== this.minute) {
      this.minute = minute;
      this.plan(t);
    }
    const m = new Matrix4();
    const q = new Quaternion();
    const v = new Vector3();
    const s = new Vector3(1, 1, 1);
    const c = new Color();
    let [close, near, far] = [0, 0, 0];
    this.roll.value = (t.seconds * 7) % 1000;
    for (const r of this.running) {
      const metre = (r.path.length * (t.seconds - r.start)) / r.seconds;
      const p = this.spot(r.path, metre, r.hint);
      r.hint = p.i;
      const d = Math.hypot(p.x - camera.position.x, p.z - camera.position.z);
      v.set(p.x, this.terrain.height(p.x, p.z) + 0.3, p.z);
      q.setFromAxisAngle(up, Math.atan2(-p.dx, -p.dz));
      c.set(paint(this.labels[r.route]!)).convertLinearToSRGB();
      if (d < 220 && Math.abs(camera.position.y - v.y) < 220 && close < CLOSE) {
        this.close.setMatrixAt(close, m.compose(v, q, s));
        this.close.setColorAt(close, c);
        close += 1;
      } else if (d < 1100 && near < NEAR) {
        this.models.setMatrixAt(near, m.compose(v, q, s));
        this.models.setColorAt(near, c);
        near += 1;
      } else if (far < 6000) {
        this.dots.setMatrixAt(far, m.compose(v, q, s));
        this.dots.setColorAt(far, c);
        far += 1;
      }
    }
    this.close.count = close;
    this.models.count = near;
    this.dots.count = far;
    for (const mesh of [this.close, this.models, this.dots]) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor!.needsUpdate = true;
    }
  }

  /** A bus near a place that still has a good way to go. With a wish, only buses of that number. */
  pick(x: number, z: number, t: CityTime, wish?: string) {
    let [best, score] = [null as Running | null, -Infinity];
    const wanted = wish && bare(wish);
    for (const r of this.running) {
      if (wanted && bare(this.labels[r.route]!.split(' ')[0]!) !== wanted) continue;
      const metre = (r.path.length * (t.seconds - r.start)) / r.seconds;
      const left = r.path.length - metre;
      if (left < (wanted ? 600 : 2500)) continue;
      const p = this.spot(r.path, metre, r.hint);
      const d = Math.hypot(p.x - x, p.z - z);
      const s = -d + Math.min(left, 9000) * 0.12;
      if (s > score) [best, score] = [r, s];
    }
    return best;
  }

  ride(
    r: Running,
    t: CityTime,
  ): { pose: { x: number; y: number; z: number; dx: number; dz: number }; info: BusRide } {
    const metre = Math.min(r.path.length, (r.path.length * (t.seconds - r.start)) / r.seconds);
    const p = this.spot(r.path, metre, r.hint);
    return {
      pose: { x: p.x, y: this.terrain.height(p.x, p.z) + 0.3, z: p.z, dx: p.dx, dz: p.dz },
      info: {
        label: this.labels[r.route]!.split(' ')[0]!,
        to: this.heads[this.headOf[r.route]!]!,
        metre,
        length: r.path.length,
        seconds: r.seconds,
      },
    };
  }
}

/** "500-D", "500 d" and "500D" are the same bus. */
const bare = (label: string) => label.toUpperCase().replaceAll(/[^A-Z0-9]/g, '');

export type RunningBus = Running;

/** Airport coaches are sky blue and AC buses red, like the real fleets. Ordinary buses are drawn in a plain blue. */
function paint(label: string) {
  if (label.startsWith('KIA')) return '#3aa7dc';
  if (label.startsWith('V-')) return '#c8322b';
  if (label.startsWith('MF')) return '#e0832a';
  return '#2d6cb3';
}
