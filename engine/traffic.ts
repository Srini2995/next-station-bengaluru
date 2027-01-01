import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  DynamicDrawUsage,
  Group,
  InstancedMesh,
  Matrix4,
  Quaternion,
  ShaderMaterial,
  Vector3,
} from 'three';
import { hash } from './data';
import { env, LIGHT } from './env';
import type { Roads } from './roads';
import { paintMaterial, solidShadow } from './solid';
import { Path } from './track';
import { auto, cab, hatch, scooter, sedan, suv, tempo } from './vehicles';
import { farAuto, farCar, farScooter } from './vehicles-far';

/** hatchback, sedan, SUV, taxi, auto, scooter, goods carrier */
type Kind = 0 | 1 | 2 | 3 | 4 | 5 | 6;
/** Half of each one's length, for keeping a gap. */
const HALF = [1.95, 2.2, 2.15, 2.2, 1.35, 0.95, 1.9] as const;
const PACE = [8.2, 8.4, 8.2, 8, 6.6, 8.6, 6.4] as const;
/** How common each one is, added up. About what you see at a signal in Bengaluru. */
const SHARE = [0.2, 0.29, 0.41, 0.48, 0.62, 0.95, 1] as const;
const MOST = 400;

interface Mover {
  kind: Kind;
  road: number;
  back: boolean;
  path: Path;
  metre: number;
  speed: number;
  /** How fast it goes right now, behind whoever is in front. */
  now: number;
  lane: number;
  colour: number;
  /** Metres it has moved over to let the visitor pass. */
  aside: number;
}

/** The visitor's own car, auto or bus: the others keep clear of it. */
export interface Own {
  x: number;
  y: number;
  z: number;
  dx: number;
  dz: number;
  /** Metres a second. */
  speed: number;
}

const COLOURS = [
  '#eceeec',
  '#eceeec',
  '#c3c8ca',
  '#7d868b',
  '#2a2f33',
  '#8f1f20',
  '#1f4479',
  '#b7a98a',
  '#3c5a4b',
  '#b5502a',
];
const up = new Vector3(0, 1, 0);

/** The light that lamps throw on the road: warm in front, a little red behind. */
function pools() {
  const g = new BufferGeometry();
  const quad = (x: number, z0: number, z1: number) => [
    -x,
    0,
    z0,
    -x,
    0,
    z1,
    x,
    0,
    z1,
    -x,
    0,
    z0,
    x,
    0,
    z1,
    x,
    0,
    z0,
  ];
  const uv = [0, 0, 0, 1, 1, 1, 0, 0, 1, 1, 1, 0];
  g.setAttribute(
    'position',
    new BufferAttribute(new Float32Array([...quad(3.1, -17, -1.4), ...quad(1.7, 1.5, 5.5)]), 3),
  );
  g.setAttribute('uv', new BufferAttribute(new Float32Array([...uv, ...uv]), 2));
  g.setAttribute('aBack', new BufferAttribute(new Float32Array(12).fill(1, 6), 1));
  const m = new InstancedMesh(
    g,
    new ShaderMaterial({
      uniforms: env,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute float aBack; varying vec2 vT; flat varying float vBack; varying vec3 vW;
        void main() {
          vT = uv; vBack = aBack;
          vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); w.y += .12; vW = w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
          gl_Position.z -= gl_Position.w * .0006;
        }`,
      fragmentShader: /* glsl */ `
        ${LIGHT}
        varying vec2 vT; flat varying float vBack; varying vec3 vW;
        void main() {
          float side = abs(vT.x - .5) * 2.;
          float k = vBack > .5
            ? exp(-vT.y * 5.) * (1. - side * side) * .28
            : smoothstep(0., .3, vT.y) * exp(-(1. - vT.y) * 1.7) * smoothstep(1., .1, side / mix(1., .45, smoothstep(.4, 1., vT.y)));
          float far = smoothstep(900., 150., distance(vW, cameraPosition));
          vec3 c = vBack > .5 ? vec3(1., .07, .03) : vec3(1., .86, .62);
          gl_FragColor = vec4(c * k * far * smoothstep(.2, .7, uNight) * .34, 1.);
        }`,
    }),
    MOST + 1,
  );
  m.instanceMatrix.setUsage(DynamicDrawUsage);
  m.frustumCulled = false;
  m.renderOrder = 4;
  m.count = 0;
  return m;
}

/** Cars, autos, scooters and goods carriers on the roads around the camera. They are drawn for life, not from data. */
export class Traffic {
  readonly group = new Group();
  /** Close up, then the plain shapes for far away. */
  private readonly meshes: InstancedMesh[];
  private readonly light = pools();
  private readonly roll = { value: 0 };
  private readonly movers: Mover[] = [];
  private readonly cells = new Map<string, number[]>();
  private readonly paths = new Map<number, Path>();
  private seed = 1;
  /** How far around the camera there is traffic. Closer together when the camera is near the ground. */
  private reach = 620;
  size = 260;
  /** Up to how far away they are drawn with every detail. */
  near = 130;

  constructor(private readonly roads: Roads) {
    const paint = paintMaterial(this.roll);
    const shapes = [
      hatch(),
      sedan(),
      suv(),
      cab(),
      auto(),
      scooter(),
      tempo(),
      farCar(),
      farAuto(),
      farScooter(),
    ];
    this.meshes = shapes.map((g) => {
      const m = new InstancedMesh(g, paint, MOST);
      m.instanceMatrix.setUsage(DynamicDrawUsage);
      m.setColorAt(0, new Color());
      m.frustumCulled = false;
      m.count = 0;
      m.userData.shadow = solidShadow;
      this.group.add(m);
      return m;
    });
    this.group.add(this.light);
    for (const [i, s] of roads.stretches.entries()) {
      const keys = new Set(
        s.points.map((p) => `${Math.floor(p.x / 250)},${Math.floor(p.z / 250)}`),
      );
      for (const key of keys) {
        const cell = this.cells.get(key);
        if (cell) cell.push(i);
        else this.cells.set(key, [i]);
      }
    }
  }

  private random() {
    this.seed += 1;
    return hash(this.seed);
  }

  private pathOf(i: number) {
    let p = this.paths.get(i);
    if (!p) {
      p = new Path(this.roads.stretches[i]!.points);
      this.paths.set(i, p);
      if (this.paths.size > 1500) this.paths.delete(this.paths.keys().next().value!);
    }
    return p;
  }

  private place(m: Mover, road: number, back: boolean, metre: number) {
    m.road = road;
    m.back = back;
    m.path = this.pathOf(road);
    m.metre = metre;
  }

  private spawn(x: number, z: number, edge: boolean): Mover | null {
    for (let tries = 0; tries < 8; tries += 1) {
      const a = this.random() * Math.PI * 2;
      const d = (edge ? 0.75 + 0.25 * this.random() : Math.sqrt(this.random())) * this.reach;
      const cell = this.cells.get(
        `${Math.floor((x + Math.cos(a) * d) / 250)},${Math.floor((z + Math.sin(a) * d) / 250)}`,
      );
      if (!cell) continue;
      const road = cell[Math.floor(this.random() * cell.length)]!;
      const s = this.roads.stretches[road]!;
      if (s.kind > 4 && this.random() < 0.5) continue;
      const k = this.random();
      const kind = SHARE.findIndex((v) => k <= v) as Kind;
      const pace = PACE[kind] * (0.75 + 0.5 * this.random());
      const m: Mover = {
        kind,
        road,
        back: false,
        path: this.pathOf(road),
        metre: 0,
        speed: pace,
        now: pace,
        lane: this.random(),
        aside: 0,
        colour: Math.floor(this.random() * COLOURS.length),
      };
      this.place(m, road, !s.oneway && this.random() < 0.5, this.random() * s.metres);
      return m;
    }
    return null;
  }

  /** Everyone on one side of one road, so that nobody drives through the one in front. */
  private follow(dt: number) {
    const roads = new Map<number, Mover[]>();
    for (const m of this.movers) {
      const key = m.road * 2 + Number(m.back);
      const list = roads.get(key);
      if (list) list.push(m);
      else roads.set(key, [m]);
    }
    for (const list of roads.values()) {
      for (const m of list) {
        let wish = m.speed;
        for (const o of list) {
          if (o === m || Math.abs(o.lane - m.lane) * this.width(m) > 1.9) continue;
          const gap = o.metre - m.metre - HALF[o.kind] - HALF[m.kind];
          if (o.metre > m.metre && gap < 12)
            wish = Math.min(wish, o.now * Math.max(0, (gap - 1) / 6));
        }
        m.now += (wish - m.now) * (1 - Math.exp(-dt * 2.4));
        m.metre += Math.max(0, m.now) * dt;
      }
    }
  }

  private width(m: Mover) {
    const s = this.roads.stretches[m.road]!;
    return s.oneway ? s.half * 2 - 2.3 : s.half - 2.2;
  }

  /** `eye` is where the camera is. `own` is what the visitor rides. */
  update(
    x: number,
    z: number,
    height: number,
    dt: number,
    hour: number,
    eye: { x: number; y: number; z: number },
    own: Own | null,
  ) {
    const show = height < 700;
    this.reach = Math.min(620, Math.max(360, height * 4 + 260));
    const busy = hour < 5 ? 0.16 : hour < 7 ? 0.45 : hour > 22 ? 0.5 : 1;
    const wanted = show ? Math.round(this.size * busy) : 0;
    while (this.movers.length > wanted) this.movers.pop();
    const fresh = this.movers.length === 0;
    for (let i = this.movers.length; i < wanted; i += 1) {
      const m = this.spawn(x, z, !fresh);
      if (!m) break;
      this.movers.push(m);
    }
    this.roll.value = (this.roll.value + dt * 8) % 1000;
    this.follow(dt);
    const counts = this.meshes.map(() => 0);
    let lit = 0;
    const [matrix, q, v, one, c] = [
      new Matrix4(),
      new Quaternion(),
      new Vector3(),
      new Vector3(1, 1, 1),
      new Color(),
    ];
    const [a, b] = [
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: 0 },
    ];
    for (const [i, m] of this.movers.entries()) {
      if (m.metre > m.path.length) {
        // Take any road on from here, but don't turn straight back.
        const here = this.roads.stretches[m.road]!;
        const node = m.back ? here.a : here.b;
        const ways = (
          this.cells.get(`${Math.floor(this.end(m).x / 250)},${Math.floor(this.end(m).z / 250)}`) ??
          []
        ).filter((r) => {
          const s = this.roads.stretches[r]!;
          return r !== m.road && (s.a === node || (!s.oneway && s.b === node));
        });
        const next = ways[Math.floor(this.random() * ways.length)];
        if (next === undefined) {
          const again = this.spawn(x, z, true);
          if (again) this.movers[i] = again;
          continue;
        }
        this.place(m, next, this.roads.stretches[next]!.a !== node, m.metre - m.path.length);
      }
      const s = this.roads.stretches[m.road]!;
      const at = m.back ? m.path.length - m.metre : m.metre;
      const dir = m.back ? -1 : 1;
      const inner = s.oneway ? -s.half + 1.2 : 1.1;
      const left = dir * (inner + (s.half - 1.1 - inner) * m.lane);
      m.path.point(at, a, left);
      m.path.point(at + dir * 3, b, left);
      const d = Math.hypot(a.x - x, a.z - z);
      if (d > this.reach * 1.25) {
        const again = this.spawn(x, z, true);
        if (again) this.movers[i] = again;
        continue;
      }
      const span = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      const [hx, hz] = [(b.x - a.x) / span, (b.z - a.z) / span];
      let over = 0;
      if (own && Math.abs(own.y - a.y) < 4) {
        const [ex, ez] = [a.x - own.x, a.z - own.z];
        const along = Math.abs(ex * own.dx + ez * own.dz);
        const off = ez * own.dx - ex * own.dz;
        const ahead = ex * hx + ez * hz > 0;
        const same = hx * own.dx + hz * own.dz > 0.4;
        if (same && !ahead && along < 24 && Math.abs(off) < 2.7)
          // Coming up from behind: slow down and stay there.
          m.now = Math.min(m.now, own.speed * Math.max(0, (along - HALF[m.kind] - 7) / 8));
        else if (along < 16 && Math.abs(off) < 2.7)
          over = ((off < 0 ? -2.7 : 2.7) - off) * Math.min(1, (16 - along) / 9);
      }
      m.aside += (over - m.aside) * (1 - Math.exp(-dt * 5));
      if (own) v.set(a.x - own.dz * m.aside, a.y + 0.1, a.z + own.dx * m.aside);
      else v.set(a.x, a.y + 0.1, a.z);
      q.setFromAxisAngle(up, Math.atan2(-hx, -hz));
      matrix.compose(v, q, one);
      const close = Math.hypot(a.x - eye.x, a.y - eye.y, a.z - eye.z) < this.near;
      const shape = close ? m.kind : m.kind === 4 ? 8 : m.kind === 5 ? 9 : 7;
      const n = counts[shape]!;
      if (n >= MOST) continue;
      counts[shape] = n + 1;
      this.meshes[shape]!.setMatrixAt(n, matrix);
      this.meshes[shape]!.setColorAt(
        n,
        c.set(m.kind === 3 ? '#eceee9' : COLOURS[m.colour]!).convertLinearToSRGB(),
      );
      if (env.uNight.value > 0.2 && lit < MOST) {
        this.light.setMatrixAt(lit, matrix);
        lit += 1;
      }
    }
    if (own && env.uNight.value > 0.2) {
      q.setFromAxisAngle(up, Math.atan2(-own.dx, -own.dz));
      this.light.setMatrixAt(lit, matrix.compose(v.set(own.x, own.y + 0.1, own.z), q, one));
      lit += 1;
    }
    this.light.count = lit;
    this.light.instanceMatrix.needsUpdate = true;
    for (const [k, mesh] of this.meshes.entries()) {
      mesh.count = counts[k]!;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor!.needsUpdate = true;
    }
  }

  private end(m: Mover) {
    return m.path.points[m.back ? 0 : m.path.points.length - 1]!;
  }
}
