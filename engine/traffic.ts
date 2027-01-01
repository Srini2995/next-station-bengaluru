import { Color, DynamicDrawUsage, Group, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three';
import { hash } from './data';
import type { Roads } from './roads';
import { solidMaterial, solidShadow } from './solid';
import { Path } from './track';
import { auto, car, scooter } from './vehicles';

interface Mover {
  kind: 0 | 1 | 2;
  road: number;
  back: boolean;
  path: Path;
  metre: number;
  speed: number;
  lane: number;
  colour: number;
}

const COLOURS = [
  '#e8e8e4',
  '#d9dbda',
  '#8f979b',
  '#2c3134',
  '#7d1f1f',
  '#274a78',
  '#c9c2b0',
  '#4c5a4d',
  '#b8bcbd',
];
const up = new Vector3(0, 1, 0);

/** Cars, autos and scooters on the roads around the camera. They are drawn for life, not from data. */
export class Traffic {
  readonly group = new Group();
  private readonly meshes: InstancedMesh[];
  private readonly movers: Mover[] = [];
  private readonly cells = new Map<string, number[]>();
  private readonly paths = new Map<number, Path>();
  private seed = 1;
  size = 260;

  constructor(private readonly roads: Roads) {
    this.meshes = [car(), auto(), scooter()].map((g) => {
      const m = new InstancedMesh(g, solidMaterial(), 400);
      m.instanceMatrix.setUsage(DynamicDrawUsage);
      m.setColorAt(0, new Color());
      m.frustumCulled = false;
      m.count = 0;
      m.userData.shadow = solidShadow;
      this.group.add(m);
      return m;
    });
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
      const d = (edge ? 0.75 + 0.25 * this.random() : Math.sqrt(this.random())) * 620;
      const cell = this.cells.get(
        `${Math.floor((x + Math.cos(a) * d) / 250)},${Math.floor((z + Math.sin(a) * d) / 250)}`,
      );
      if (!cell) continue;
      const road = cell[Math.floor(this.random() * cell.length)]!;
      const s = this.roads.stretches[road]!;
      if (s.kind > 4 && this.random() < 0.5) continue;
      const k = this.random();
      const kind = k < 0.44 ? 0 : k < 0.68 ? 1 : 2;
      const m: Mover = {
        kind,
        road,
        back: false,
        path: this.pathOf(road),
        metre: 0,
        speed: (kind === 0 ? 8 : kind === 1 ? 6.6 : 8.4) * (0.75 + 0.5 * this.random()),
        lane: this.random(),
        colour: Math.floor(this.random() * COLOURS.length),
      };
      this.place(m, road, !s.oneway && this.random() < 0.5, this.random() * s.metres);
      return m;
    }
    return null;
  }

  update(x: number, z: number, height: number, dt: number, hour: number) {
    const show = height < 700;
    const busy = hour < 5 ? 0.16 : hour < 7 ? 0.45 : hour > 22 ? 0.5 : 1;
    const wanted = show ? Math.round(this.size * busy) : 0;
    while (this.movers.length > wanted) this.movers.pop();
    const fresh = this.movers.length === 0;
    for (let i = this.movers.length; i < wanted; i += 1) {
      const m = this.spawn(x, z, !fresh);
      if (!m) break;
      this.movers.push(m);
    }
    const counts = [0, 0, 0];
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
      m.metre += m.speed * dt;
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
      if (d > 760) {
        const again = this.spawn(x, z, true);
        if (again) this.movers[i] = again;
        continue;
      }
      const n = counts[m.kind]!;
      if (n >= 400) continue;
      counts[m.kind] = n + 1;
      v.set(a.x, a.y + 0.1, a.z);
      q.setFromAxisAngle(up, Math.atan2(-(b.x - a.x), -(b.z - a.z)));
      this.meshes[m.kind]!.setMatrixAt(n, matrix.compose(v, q, one));
      this.meshes[m.kind]!.setColorAt(n, c.set(COLOURS[m.colour]!).convertLinearToSRGB());
    }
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
