import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  DynamicDrawUsage,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  SRGBColorSpace,
  Vector3,
} from 'three';
import { toXZ } from '@/lib/geo';
import {
  lines,
  patterns,
  stationById,
  stations,
  trainsAt,
  type LineId,
  type Station,
  type Train,
} from '@/lib/metro';
import type { CityTime } from '@/lib/clock';
import { env, LIGHT } from './env';
import { ribbons, ribbonVertex, type Point } from './roads';
import { LINE, paintMaterial, Solid, solidMaterial, solidShadow } from './solid';
import type { Terrain } from './terrain';
import { Path, railPoints, type TrackFile } from './track';
import { coach } from './vehicles';
import { farCoach } from './vehicles-far';

const CARS = 6;
const CAR = 21.9;
/** Half the gap between the two tracks. Trains keep to the left. */
const SIDE = 2.15;
const PLATFORM = 138;
const MAX_TRAINS = 110;

export interface Track {
  id: LineId;
  color: string;
  path: Path;
  file: TrackFile;
  /** Metres from the start of the line to each of its stations. */
  stops: number[];
}

export interface Pose extends Point {
  /** Unit vector ahead. */
  dx: number;
  dy: number;
  dz: number;
  underground: boolean;
}

const up = new Vector3(0, 1, 0);

export class Metro {
  /** Everything above ground. */
  readonly group = new Group();
  /** Tunnels and underground stations, shown only while the camera is down there. */
  readonly under = new Group();
  readonly tracks = new Map<LineId, Track>();
  /** End coaches and middle coaches: close up, then far away. */
  private readonly stock: InstancedMesh[];
  private readonly solid = solidMaterial({}, true);
  private signs: { mesh: Mesh; station: string } | null = null;
  trains: Train[] = [];

  private constructor(private readonly terrain: Terrain) {
    const paint = paintMaterial();
    this.stock = [
      new InstancedMesh(coach(true), paint, MAX_TRAINS * 2),
      new InstancedMesh(coach(false), paint, MAX_TRAINS * 4),
      new InstancedMesh(farCoach(true), paint, MAX_TRAINS * 2),
      new InstancedMesh(farCoach(false), paint, MAX_TRAINS * 4),
    ];
    for (const m of this.stock) {
      m.instanceMatrix.setUsage(DynamicDrawUsage);
      m.setColorAt(0, new Color());
      m.frustumCulled = false;
      m.userData.shadow = solidShadow;
    }
  }

  static async load(terrain: Terrain, signal: AbortSignal) {
    const response = await fetch('/data/tracks.json', { signal });
    const files = (await response.json()) as Record<LineId, TrackFile>;
    const metro = new Metro(terrain);
    for (const line of lines) {
      const file = files[line.id];
      metro.tracks.set(line.id, {
        id: line.id,
        // A little bluer than on paper, because warm light turns purple into pink.
        color: line.id === 'purple' ? '#742f97' : line.color,
        path: new Path(railPoints(file, terrain)),
        file,
        stops: file.at.map((i) => i * file.step),
      });
    }
    metro.build();
    return metro;
  }

  /** Where a station is on a line, in metres. */
  metreOf(line: LineId, station: string) {
    const at = lines.find((l) => l.id === line)!.stations.indexOf(station);
    return this.tracks.get(line)!.stops[at]!;
  }

  private decks: Map<string, Point[]> | null = null;

  /** Metres to the closest raised track, seen from above. More than 60 is given as 60. */
  overhead(x: number, z: number) {
    const size = 60;
    if (!this.decks) {
      this.decks = new Map();
      for (const { path, file } of this.tracks.values())
        for (const [i, p] of path.points.entries()) {
          if ((file.h[i] ?? 0) < 4) continue;
          const key = `${Math.floor(p.x / size)},${Math.floor(p.z / size)}`;
          const cell = this.decks.get(key);
          if (cell) cell.push(p);
          else this.decks.set(key, [p]);
        }
    }
    let best = size;
    const [cx, cz] = [Math.floor(x / size), Math.floor(z / size)];
    for (let i = cx - 1; i <= cx + 1; i += 1)
      for (let j = cz - 1; j <= cz + 1; j += 1)
        for (const p of this.decks.get(`${i},${j}`) ?? [])
          best = Math.min(best, Math.hypot(p.x - x, p.z - z));
    return best;
  }

  private metresBetween = (p: number, at: number) => {
    const pattern = patterns[p]!;
    return Math.abs(
      this.metreOf(pattern.line, stations[pattern.stops[at + 1]!]!.id) -
        this.metreOf(pattern.line, stations[pattern.stops[at]!]!.id),
    );
  };

  private build() {
    const pillars: Matrix4[] = [];
    const caps: Matrix4[] = [];
    for (const track of this.tracks.values()) {
      const { h } = track.file;
      let from = 0;
      // Cut each line into stretches that run above ground and stretches that don't.
      for (let i = 1; i <= h.length; i += 1) {
        const above = h[from]! > -5;
        if (i === h.length || h[i]! > -5 !== above) {
          if (i - from > 1) {
            const end = Math.min(h.length - 1, i);
            if (above) this.viaduct(track, from, end);
            else this.tunnel(track, from, end);
          }
          from = i;
        }
      }
      const q = new Quaternion();
      const p: Point = { x: 0, y: 0, z: 0 };
      const ahead: Point = { x: 0, y: 0, z: 0 };
      for (let m = 14; m < track.path.length; m += 28) {
        const i = Math.round(m / track.file.step);
        if ((h[i] ?? 0) < 5) continue;
        track.path.point(m, p);
        track.path.point(m + 2, ahead);
        q.setFromAxisAngle(up, Math.atan2(-(ahead.x - p.x), -(ahead.z - p.z)));
        const g = this.terrain.height(p.x, p.z) - 1;
        pillars.push(
          new Matrix4().compose(new Vector3(p.x, g, p.z), q, new Vector3(1, p.y - 2.6 - g, 1)),
        );
        caps.push(new Matrix4().compose(new Vector3(p.x, p.y, p.z), q, new Vector3(1, 1, 1)));
      }
    }
    const concrete = '#b9b4a9';
    const pillar = new Solid()
      .ink(concrete)
      .lathe(
        0,
        0,
        0,
        [
          [1.05, 0],
          [1.05, 1],
        ],
        10,
      )
      .geometry();
    const cap = new Solid().ink(concrete).taper(0, -2.9, 0, 2.2, 1, 2.1, 6.4, 2.1).geometry();
    this.add(pillar, pillars);
    this.add(cap, caps);
    this.buildStations();
    this.buildLines();
    this.group.add(...this.stock);
  }

  /** From high up the lines are drawn in their own colours, as on the map in the train. */
  private buildLines() {
    for (const track of this.tracks.values()) {
      const c = new Color(track.color);
      const material = new ShaderMaterial({
        uniforms: { ...env, uThin: { value: 1.9 }, uInk: { value: c }, uShow: this.lineShow },
        defines: { LIFT: '30.' },
        side: DoubleSide,
        transparent: true,
        depthWrite: false,
        vertexShader: ribbonVertex,
        fragmentShader: `${LIGHT} uniform vec3 uInk; uniform float uShow; varying vec3 vW; varying vec2 vUv; varying float vHalf; void main() { float e = smoothstep(1., .55, abs(vUv.y) / vHalf); gl_FragColor = vec4(uInk * mix(1.15, 2.4, uNight), e * uShow); }`,
      });
      const points = track.path.points.map((p) => ({
        x: p.x,
        y: Math.max(p.y, this.terrain.height(p.x, p.z)) + 1,
        z: p.z,
      }));
      this.linesGroup.add(ribbons([{ points, half: 5, kind: 20 }], material, 6, 1e6));
    }
    this.group.add(this.linesGroup);
  }

  private readonly lineShow = { value: 0 };
  private readonly linesGroup = new Group();

  /** Fades the coloured lines in as the camera rises. 0 to 1. */
  showLines(k: number) {
    this.lineShow.value = k;
    this.linesGroup.visible = k > 0.01;
  }

  private add(geometry: BufferGeometry, list: Matrix4[], colours?: string[]) {
    const mesh = new InstancedMesh(geometry, this.solid, list.length);
    for (const [i, m] of list.entries()) mesh.setMatrixAt(i, m);
    if (colours)
      for (const [i, c] of colours.entries())
        mesh.setColorAt(i, new Color(c).convertLinearToSRGB());
    mesh.frustumCulled = false;
    mesh.userData.shadow = solidShadow;
    this.group.add(mesh);
    return mesh;
  }

  private sweep(
    track: Track,
    from: number,
    to: number,
    ring: readonly (readonly [number, number])[],
    inside: boolean,
    shift = 0,
  ) {
    const pts = track.path.points;
    const n = to - from + 1;
    const edges = ring.length - 1;
    const position = new Float32Array(n * edges * 6);
    const normal = new Float32Array(n * edges * 6);
    const info = new Float32Array(n * edges * 4);
    const index: number[] = [];
    const [ox, oz] = [pts[from]!.x, pts[from]!.z];
    let v = 0;
    for (let i = 0; i < n; i += 1) {
      const p = pts[from + i]!;
      const a = pts[Math.max(0, from + i - 1)]!;
      const b = pts[Math.min(pts.length - 1, from + i + 1)]!;
      const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      // (lx, lz) points to the left.
      const [lx, lz] = [(b.z - a.z) / l, -(b.x - a.x) / l];
      for (let e = 0; e < edges; e += 1) {
        const [x0, y0] = ring[e]!;
        const [x1, y1] = ring[e + 1]!;
        const k = Math.hypot(x1 - x0, y1 - y0) || 1;
        const s = inside ? -1 : 1;
        const [nx, ny] = [(s * (y1 - y0)) / k, (-s * (x1 - x0)) / k];
        for (const [x, y] of [
          [x0, y0],
          [x1, y1],
        ] as const) {
          const out = -(x + shift);
          position.set([p.x - ox + lx * out, p.y + y, p.z - oz + lz * out], v * 3);
          normal.set([-lx * nx, ny, -lz * nx], v * 3);
          info.set([x, (from + i) * track.file.step], v * 2);
          v += 1;
        }
        if (i > 0) {
          const q = v - 2;
          const o = q - edges * 2;
          if (inside) index.push(o, q, o + 1, o + 1, q, q + 1);
          else index.push(o, o + 1, q, q, o + 1, q + 1);
        }
      }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(position, 3));
    g.setAttribute('normal', new BufferAttribute(normal, 3));
    g.setAttribute('aInfo', new BufferAttribute(info, 2));
    g.setIndex(index);
    g.computeBoundingSphere();
    return { g, ox, oz };
  }

  private readonly deck = new ShaderMaterial({
    uniforms: env,
    side: DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec2 aInfo; varying vec3 vW, vN; varying vec2 vI;
      void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normal; vI = aInfo; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      ${LIGHT}
      varying vec3 vW, vN; varying vec2 vI;
      void main() {
        vec3 n = normalize(vN);
        float far = distance(vW, cameraPosition);
        vec3 c = vec3(.50, .48, .44) * (.9 + .2 * noise2(vec2(vI.y * .21, vW.y * .8)));
        // Dark streaks where rain runs off the edge.
        c *= 1. - .2 * smoothstep(.55, .9, noise2(vec2(vI.y * .9, 3.))) * step(abs(n.y), .5);
        if (n.y > .8 && abs(vI.x) < 4.2) {
          float near = smoothstep(420., 90., far), w = fwidth(vI.x);
          c = vec3(.30, .285, .27);
          float a = abs(abs(vI.x) - ${SIDE.toFixed(2)});
          float tie = step(.5, fract(vI.y / .7)) * step(a, 1.2);
          c = mix(c, vec3(.42, .41, .39), tie * near);
          c = mix(c, vec3(.66, .65, .63), smoothstep(.055 + w, .045, abs(a - .7175)) * mix(.5, 1., near));
          c = mix(c, vec3(.55, .40, .12), smoothstep(.05 + w, .04, abs(a - 1.45)) * near * .7);
        }
        gl_FragColor = vec4(air(lit(c, n, vW, 1.), vW), 1.);
      }`,
  });
  private readonly deckShadow = new ShaderMaterial({
    side: DoubleSide,
    vertexShader:
      'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'void main() {}',
    colorWrite: false,
  });

  private viaduct(track: Track, from: number, to: number) {
    const ring = [
      [-4.55, 1.05],
      [-4.55, -0.5],
      [-2.3, -1.9],
      [2.3, -1.9],
      [4.55, -0.5],
      [4.55, 1.05],
      [4.3, 1.05],
      [4.3, -0.12],
      [-4.3, -0.12],
      [-4.3, 1.05],
      [-4.55, 1.05],
    ] as const;
    for (let a = from; a < to; a += 120) {
      const { g, ox, oz } = this.sweep(track, a, Math.min(to, a + 120), ring, false);
      const mesh = new Mesh(g, this.deck);
      mesh.position.set(ox, 0, oz);
      mesh.userData.shadow = this.deckShadow;
      this.group.add(mesh);
    }
  }

  private readonly lining = new ShaderMaterial({
    uniforms: { ...env, uLine: { value: new Color() } },
    side: DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec2 aInfo; varying vec3 vW; varying vec2 vI; varying vec3 vN;
      void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vI = aInfo; vN = normal; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      ${LIGHT}
      varying vec3 vW; varying vec2 vI; varying vec3 vN;
      void main() {
        float far = distance(vW, cameraPosition);
        float ring = smoothstep(.0, .06, abs(fract(vI.y / 1.5) - .5) - .44);
        float lamp = smoothstep(7., 0., abs(fract(vI.y / 18.) - .5) * 18.);
        vec3 c = vec3(.34, .345, .34) * (1. - ring * .45) * (.8 + .4 * noise2(vec2(vI.y * .7, vW.y * 2.)));
        if (vN.y > .7) c = mix(vec3(.16), vec3(.6), smoothstep(.07, .05, abs(abs(vI.x) - .7175)));
        vec3 o = c * (vec3(.045, .06, .075) + vec3(1., .86, .62) * lamp * .75);
        o += vec3(1., .93, .78) * smoothstep(.5, .0, abs(fract(vI.y / 18.) - .5) * 18. - .45) * smoothstep(.25, .1, abs(vW.y - vW.y)) * 0.;
        // The train's own headlight.
        o += c * vec3(1., .95, .85) * 1.6 / (1. + far * far * .0016);
        gl_FragColor = vec4(mix(o, vec3(.008, .011, .016), 1. - exp(-far * .006)), 1.);
      }`,
  });

  private tunnel(track: Track, from: number, to: number) {
    const R = 2.75;
    const ring: [number, number][] = [];
    // A bored tunnel with a flat floor.
    for (let i = 0; i <= 18; i += 1) {
      const a = ((-52 + (284 * i) / 18) * Math.PI) / 180;
      ring.push([Math.cos(a) * R, 2.05 + Math.sin(a) * R]);
    }
    ring.push(ring[0]!);
    for (const side of [-SIDE * 1.5, SIDE * 1.5]) {
      const { g, ox, oz } = this.sweep(
        track,
        Math.max(0, from - 1),
        Math.min(track.path.points.length - 1, to + 1),
        ring,
        true,
        side,
      );
      const mesh = new Mesh(g, this.lining);
      mesh.position.set(ox, 0, oz);
      this.under.add(mesh);
    }
  }

  private buildStations() {
    const raised: Matrix4[] = [];
    const colours: string[] = [];
    const deep: Matrix4[] = [];
    const deepColours: string[] = [];
    const doors: Matrix4[] = [];
    const p: Point = { x: 0, y: 0, z: 0 };
    const q = new Quaternion();
    for (const track of this.tracks.values()) {
      for (const [k, metre] of track.stops.entries()) {
        const pose = this.pose(track.id, metre, 1);
        q.setFromAxisAngle(up, Math.atan2(-pose.dx, -pose.dz));
        track.path.point(metre, p);
        const m = new Matrix4().compose(new Vector3(p.x, p.y, p.z), q, new Vector3(1, 1, 1));
        const station = stationById.get(lines.find((l) => l.id === track.id)!.stations[k]!)!;
        if (station.level === 'underground') {
          deep.push(m);
          deepColours.push(track.color);
        } else {
          raised.push(m);
          colours.push(track.color);
        }
      }
    }
    for (const station of stations) {
      if (station.level !== 'underground') continue;
      const c = toXZ(station.lat, station.lon);
      for (const [, lat, lon] of station.exits) {
        const e = toXZ(lat, lon);
        q.setFromAxisAngle(up, Math.atan2(e.x - c.x, e.z - c.z));
        doors.push(
          new Matrix4().compose(
            new Vector3(e.x, this.terrain.height(e.x, e.z), e.z),
            q,
            new Vector3(1, 1, 1),
          ),
        );
      }
    }
    this.add(raisedStation(), raised, colours);
    this.add(exitPavilion(), doors);
    const hall = new InstancedMesh(deepStation(), lampLit, deep.length);
    for (const [i, m] of deep.entries()) {
      hall.setMatrixAt(i, m);
      hall.setColorAt(i, new Color(deepColours[i]!).convertLinearToSRGB());
    }
    hall.frustumCulled = false;
    this.under.add(hall);
  }

  /** The rail at a distance along a line, for a train going up (1) or down (-1) the line. */
  pose(line: LineId, metre: number, dir: 1 | -1): Pose {
    const { path, file } = this.tracks.get(line)!;
    const a = path.point(metre - 5, { x: 0, y: 0, z: 0 }, dir * SIDE);
    const b = path.point(metre + 5, { x: 0, y: 0, z: 0 }, dir * SIDE);
    const l = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) || 1;
    const h = file.h[Math.min(file.h.length - 1, Math.max(0, Math.round(metre / file.step)))]!;
    return {
      x: (a.x + b.x) / 2,
      y: (a.y + b.y) / 2,
      z: (a.z + b.z) / 2,
      dx: (dir * (b.x - a.x)) / l,
      dy: (dir * (b.y - a.y)) / l,
      dz: (dir * (b.z - a.z)) / l,
      underground: h < -5,
    };
  }

  /** How far along its line a train is, and which way it goes. */
  where(train: Train): {
    metre: number;
    dir: 1 | -1;
    next: Station | null;
    from: Station;
    to: Station;
  } {
    const pattern = patterns[train.pattern]!;
    const from = stations[pattern.stops[train.at]!]!;
    const nextIndex = pattern.stops[train.at + 1];
    const a = this.metreOf(train.line, from.id);
    const next = nextIndex === undefined ? null : stations[nextIndex]!;
    const b = next ? this.metreOf(train.line, next.id) : a;
    const dir =
      this.metreOf(train.line, stations[pattern.stops.at(-1)!]!.id) >=
      this.metreOf(train.line, stations[pattern.stops[0]!]!.id)
        ? 1
        : -1;
    return {
      metre: a + (b - a) * train.along,
      dir,
      next,
      from,
      to: stations[pattern.stops.at(-1)!]!,
    };
  }

  /** Puts every train where the timetable says it is. `extra` adds the train the visitor rides on the home page. */
  update(
    t: CityTime,
    eye: { x: number; y: number; z: number },
    extra: { line: LineId; metre: number; dir: 1 | -1 } | null = null,
    hide = false,
  ) {
    this.trains = trainsAt(t, this.metresBetween);
    const all = hide
      ? []
      : this.trains
          .slice(0, MAX_TRAINS - 1)
          .map((train) => ({ line: train.line, ...this.where(train) }));
    const list: { line: LineId; metre: number; dir: 1 | -1 }[] = extra ? [...all, extra] : all;
    const m = new Matrix4();
    const q = new Quaternion();
    const turn = new Quaternion();
    const pos = new Vector3();
    const one = new Vector3(1, 1, 1);
    const from = new Vector3(0, 0, -1);
    const dirV = new Vector3();
    const colour = new Color();
    const counts = [0, 0, 0, 0];
    for (const { line, metre, dir } of list) {
      const track = this.tracks.get(line)!;
      colour.set(track.color).convertLinearToSRGB();
      for (let i = 0; i < CARS; i += 1) {
        const mid = metre + dir * ((CARS - 1) / 2 - i) * CAR;
        const a = track.path.point(mid - 7.5, { x: 0, y: 0, z: 0 }, dir * SIDE);
        const b = track.path.point(mid + 7.5, { x: 0, y: 0, z: 0 }, dir * SIDE);
        pos.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
        dirV
          .set(b.x - a.x, b.y - a.y, b.z - a.z)
          .multiplyScalar(dir)
          .normalize();
        turn.setFromUnitVectors(from, dirV);
        // setFromUnitVectors may roll the coach over. Build it from heading and slope instead.
        q.setFromAxisAngle(up, Math.atan2(-dirV.x, -dirV.z));
        turn.setFromAxisAngle(new Vector3(1, 0, 0), Math.asin(dirV.y));
        q.multiply(turn);
        const last = i === CARS - 1;
        const end = i === 0 || last;
        if (last) q.multiply(turn.setFromAxisAngle(up, Math.PI));
        const far = Math.hypot(pos.x - eye.x, pos.y - eye.y, pos.z - eye.z) > 420;
        const shape = (end ? 0 : 1) + (far ? 2 : 0);
        const mesh = this.stock[shape]!;
        mesh.setMatrixAt(counts[shape]!, m.compose(pos, q, one));
        mesh.setColorAt(counts[shape]!, colour);
        counts[shape]! += 1;
      }
    }
    for (const [i, mesh] of this.stock.entries()) {
      mesh.count = counts[i]!;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor!.needsUpdate = true;
    }
  }

  /** Name boards on the platforms of one station, in Kannada and English. Only the closest station has them. */
  sign(id: string | null, line?: LineId) {
    if (this.signs?.station === `${id}${line}`) return;
    if (this.signs) {
      this.signs.mesh.removeFromParent();
      this.signs.mesh.geometry.dispose();
      const old = this.signs.mesh.material as ShaderMaterial;
      (old.uniforms.uText!.value as CanvasTexture).dispose();
      old.dispose();
      this.signs = null;
    }
    const station = id ? stationById.get(id) : undefined;
    if (!station || !line) return;
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 256;
    const c = canvas.getContext('2d')!;
    const family =
      getComputedStyle(document.documentElement).getPropertyValue('--anek').trim() || 'sans-serif';
    c.fillStyle = '#16302a';
    c.fillRect(0, 0, 1024, 256);
    c.fillStyle = this.tracks.get(line)!.color;
    c.fillRect(0, 226, 1024, 30);
    c.fillStyle = '#ffffff';
    c.textAlign = 'center';
    const write = (text: string, y: number, size: number, weight: number) => {
      c.font = `${weight} ${size}px ${family}`;
      const w = c.measureText(text).width;
      if (w > 960) c.font = `${weight} ${(size * 960) / w}px ${family}`;
      c.fillText(text, 512, y);
    };
    write(station.kn, 104, 92, 700);
    write(station.name, 196, 78, 600);
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 4;
    const g = new BufferGeometry();
    const board = new PlaneGeometry(7.2, 1.8);
    const [position, uv, index]: [number[], number[], number[]] = [[], [], []];
    const deep = station.level === 'underground';
    for (const side of [-1, 1])
      for (const along of [-42, 0, 42]) {
        const base = position.length / 3;
        const source = board.getAttribute('position');
        for (let i = 0; i < 4; i += 1) {
          // The boards face the train.
          position.push(
            side * (deep ? 11.55 : 9.35),
            source.getY(i) + (deep ? 3.3 : 3.7),
            along + side * source.getX(i),
          );
          uv.push(board.getAttribute('uv').getX(i), board.getAttribute('uv').getY(i));
        }
        const turn = [0, 2, 1, 2, 3, 1].map((v) => v + base);
        index.push(...turn);
      }
    g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
    g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
    g.setIndex(index);
    const mesh = new Mesh(
      g,
      new ShaderMaterial({
        uniforms: { ...env, uText: { value: map } },
        side: DoubleSide,
        vertexShader:
          'varying vec2 vT; varying vec3 vW; void main() { vT = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader: `${LIGHT} uniform sampler2D uText; varying vec2 vT; varying vec3 vW; void main() { vec2 t = gl_FrontFacing ? vec2(1. - vT.x, vT.y) : vT; vec3 c = texture2D(uText, t).rgb; gl_FragColor = vec4(c * ${deep ? '1.1' : 'mix(uSky * 1.1 + uSunCol * .12, vec3(1.), uNight)'}, 1.); }`,
      }),
    );
    const pose = this.pose(line, this.metreOf(line, station.id), 1);
    const centre = this.tracks
      .get(line)!
      .path.point(this.metreOf(line, station.id), { x: 0, y: 0, z: 0 });
    mesh.position.set(centre.x, centre.y, centre.z);
    mesh.rotation.y = Math.atan2(-pose.dx, -pose.dz);
    (deep ? this.under : this.group).add(mesh);
    this.signs = { mesh, station: `${id}${line}` };
  }
}

/** A raised station: two side platforms under a long curved roof, with the ticket hall below. */
function raisedStation() {
  const s = new Solid();
  const L = PLATFORM / 2;
  const concrete = '#c4bfb4';
  const steel = '#e9ebe8';
  // ticket hall under the track
  s.ink('#aaa69c')
    .box(0, -7.4, 0, 21, 0.5, PLATFORM * 0.72, true)
    .box(0, -2.5, 0, 21.4, 0.7, PLATFORM, true);
  s.ink('#8fa3a3', 0.55);
  for (const k of [-1, 1]) s.box(k * 10.3, -6.9, 0, 0.16, 4.4, PLATFORM * 0.7);
  s.ink(LINE, 0.25);
  for (const k of [-1, 1]) s.box(k * 10.6, -3.2, 0, 0.3, 0.75, PLATFORM * 0.72);
  s.ink(concrete);
  for (const z of [-46, -15.5, 15.5, 46])
    for (const x of [-8.6, 8.6]) s.box(x, -15, z, 1.3, 12.6, 1.3);
  // stairs down to the street
  for (const [x, z] of [
    [-13.4, 30],
    [13.4, -30],
  ] as const) {
    s.ink('#b5b0a5')
      .box(x, -15, z, 4.6, 7.6, 11)
      .ink('#7d8d8d', 0.4)
      .box(x, -7.4, z, 4.6, 3, 11)
      .ink(steel)
      .box(x, -4.4, z, 5.6, 0.35, 12);
  }
  for (const k of [-1, 1]) {
    // platform, its yellow safety line and its back wall
    s.ink('#d5d0c4').box(k * 6.95, -0.4, 0, 5.1, 1.42, PLATFORM);
    s.ink('#f2c500').box(k * 4.85, 1.02, 0, 0.5, 0.02, PLATFORM);
    s.ink(concrete).box(k * 9.6, -0.4, 0, 0.25, 2.6, PLATFORM);
    s.ink(LINE, 0.3).box(k * 9.76, 1.5, 0, 0.12, 0.6, PLATFORM);
    for (let z = -L + 6; z < L; z += 11.5) s.ink(steel).box(k * 8.9, 1, z, 0.35, 5.2, 0.35);
    for (let z = -L + 12; z < L; z += 23) s.ink('#4b6a63').box(k * 8, 1.02, z, 0.6, 0.45, 2.6);
    s.ink('#fff4dc', 1).box(k * 7, 5.95, 0, 0.16, 0.08, PLATFORM * 0.94, true);
  }
  // The roof is a flat arc, open along the middle.
  const arc = (r: number): [number, number] => {
    const a = (r * 62 * Math.PI) / 180;
    return [Math.sin(a) * 12.4, 1.6 + Math.cos(a) * 7.4];
  };
  const steps = 8;
  for (const k of [-1, 1]) {
    for (let i = 0; i < steps; i += 1) {
      const a = arc(k * (0.12 + (0.88 * i) / steps));
      const b = arc(k * (0.12 + (0.88 * (i + 1)) / steps));
      const [o, q] = k > 0 ? [a, b] : [b, a];
      s.ink(i > 5 ? '#dfe3e1' : steel);
      s.quad([o[0], o[1], L], [q[0], q[1], L], [q[0], q[1], -L], [o[0], o[1], -L]);
      s.ink('#9aa09d', 0.12).quad(
        [o[0], o[1] - 0.18, -L],
        [q[0], q[1] - 0.18, -L],
        [q[0], q[1] - 0.18, L],
        [o[0], o[1] - 0.18, L],
      );
    }
  }
  for (let z = -L; z <= L + 0.1; z += PLATFORM / 12) {
    for (let i = -steps; i < steps; i += 1) {
      const [a, b] = [arc(i / steps), arc((i + 1) / steps)];
      s.ink('#8d9592').quad(
        [a[0], a[1] + 0.22, z + 0.14],
        [b[0], b[1] + 0.22, z + 0.14],
        [b[0], b[1] + 0.22, z - 0.14],
        [a[0], a[1] + 0.22, z - 0.14],
      );
      s.quad(
        [a[0], a[1] - 0.25, z + 0.14],
        [b[0], b[1] - 0.25, z + 0.14],
        [b[0], b[1] + 0.22, z + 0.14],
        [a[0], a[1] + 0.22, z + 0.14],
      );
    }
  }
  return s.geometry();
}

/** The glass hood over an underground station's stairs. */
function exitPavilion() {
  const s = new Solid();
  s.ink('#b8b2a6').box(0, 0, 0, 5.2, 0.9, 9);
  s.ink('#9fb4b3', 0.55).box(0, 0.9, 0, 4.9, 2.2, 8.6);
  s.ink('#8f3a9c', 0.5).box(0, 3.1, 0, 5.8, 0.55, 9.8, true);
  s.ink('#ece9e0', 0.9).panes('front', 4.92, 0, 0, 1, 3.18, 2.2, 0.4);
  s.ink('#5d6664')
    .box(3.4, 0, 3.6, 0.2, 5.4, 0.2)
    .ink('#8f3a9c', 0.9)
    .box(3.4, 4.6, 3.6, 1.5, 1.5, 0.22);
  return s.geometry();
}

/** An underground station: one wide hall with the tracks between two platforms. */
function deepStation() {
  const s = new Solid();
  const L = PLATFORM / 2;
  const wall = '#d9d6cc';
  const q = (
    a: readonly [number, number, number],
    b: readonly [number, number, number],
    c: readonly [number, number, number],
    d: readonly [number, number, number],
  ) => s.quad(a, b, c, d);
  s.ink('#5e6060');
  q([-5.6, -0.1, L], [5.6, -0.1, L], [5.6, -0.1, -L], [-5.6, -0.1, -L]);
  s.ink('#e8e5dc', 0.25);
  q([-12, 6.6, -L], [12, 6.6, -L], [12, 6.6, L], [-12, 6.6, L]);
  for (const k of [-1, 1]) {
    s.ink('#c9c4b7').box(k * 8.8, -0.2, 0, 6.4, 1.22, PLATFORM);
    s.ink('#f2c500').box(k * 5.75, 1.02, 0, 0.5, 0.02, PLATFORM);
    s.ink(wall);
    if (k > 0) q([12, 1, L], [12, 1, -L], [12, 6.6, -L], [12, 6.6, L]);
    else q([-12, 1, -L], [-12, 1, L], [-12, 6.6, L], [-12, 6.6, -L]);
    s.ink(LINE, 0.4).box(k * 11.9, 4.6, 0, 0.14, 0.5, PLATFORM);
    s.ink('#fff7e6', 1).box(k * 8.6, 6.35, 0, 0.5, 0.12, PLATFORM * 0.96, true);
    s.ink('#fff7e6', 1).box(k * 5.9, 6.4, 0, 0.18, 0.1, PLATFORM * 0.96, true);
    for (let z = -L + 8; z < L; z += 12.2)
      s.ink('#eceae2')
        .cylinder(k * 8.6, 1, z, 0.45, 5.4, 14)
        .ink(LINE, 0.2)
        .cylinder(k * 8.6, 2.1, z, 0.47, 0.3, 14);
    for (let z = -L + 14; z < L; z += 24.4) s.ink('#4b6a63').box(k * 10.6, 1.02, z, 0.6, 0.45, 2.6);
  }
  for (const z of [-L, L]) {
    s.ink('#3b3e3f')
      .box(-9.5, -0.2, z, 6, 7, 0.4)
      .box(9.5, -0.2, z, 6, 7, 0.4)
      .box(0, 4.9, z, 13, 2, 0.4)
      .box(0, -0.2, z, 1, 6, 0.4);
  }
  return s.geometry();
}

/** Below ground there is no sun: light comes from the ceiling. */
const lampLit = new ShaderMaterial({
  uniforms: env,
  vertexShader: /* glsl */ `
    attribute vec4 aInk; varying vec3 vW, vN; varying vec4 vInk;
    void main() {
      vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.);
      vW = w.xyz; vN = mat3(instanceMatrix) * normal; vInk = aInk;
      if (aInk.r > .99 && aInk.g < .01 && aInk.b > .99) vInk.rgb = instanceColor;
      gl_Position = projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: /* glsl */ `
    ${LIGHT}
    varying vec3 vW, vN; varying vec4 vInk;
    void main() {
      vec3 c = pow(vInk.rgb, vec3(2.2));
      float far = distance(vW, cameraPosition);
      vec3 o = c * (.42 + .5 * max(vN.y, 0.) + .2 * abs(vN.x)) + c * vInk.a * 1.3;
      gl_FragColor = vec4(mix(o, vec3(.03, .035, .04), 1. - exp(-far * .0025)), 1.);
    }`,
});
