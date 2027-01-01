import { Color, Mesh, Vector3, type BufferGeometry } from 'three';
import { atSeconds, cityTime, type CityTime } from '@/lib/clock';
import type { LineId, Station, Train } from '@/lib/metro';
import { sunAt } from '@/lib/sun';
import type { Buses, RunningBus } from './buses';
import { env, setSun } from './env';
import { makeLand } from './land';
import { Landmarks } from './landmarks';
import { Metro, type Pose } from './metro';
import { makeMist } from './mist';
import { Roads, type Drive } from './roads';
import { Shadows } from './shadow';
import { flight, lerp, smoothstep, type Shot } from './shot';
import { makeRain } from './rain';
import { makeSky } from './sky';
import { paintMaterial, solidShadow } from './solid';
import { LEVELS, Stage } from './stage';
import { Terrain } from './terrain';
import { Tiles } from './tiles';
import { Path, smooth } from './track';
import { Traffic, type Own } from './traffic';
import { auto, bus, hatch } from './vehicles';

export type View = 'beside' | 'front' | 'window';
export type Wheels = 'car' | 'auto' | 'bus' | 'walk';

export type Ride =
  | {
      kind: 'metro';
      key: string;
      line: LineId;
      station: Station;
      next: Station | null;
      to: Station;
      stopped: boolean;
      speed: number;
      underground: boolean;
    }
  | { kind: 'bus'; label: string; to: string; metre: number; length: number; speed: number }
  | {
      kind: Exclude<Wheels, 'bus'>;
      metre: number;
      length: number;
      speed: number;
      road: string;
      done: boolean;
      /** The visitor steers. Then `metre` and `length` say nothing, and `away` is the distance to the goal. */
      hand: boolean;
      away: number;
    };

export interface FrameState {
  time: CityTime;
  ms: number;
  trains: number;
  buses: number;
  ride: Ride | null;
  shot: Shot;
  sun: number;
}

/** A vehicle that is moved by scrolling, not by the clock. */
export type Puppet =
  | { kind: 'metro'; line: LineId; metre: number; dir: 1 | -1 }
  | { kind: Wheels; path: Path; metre: number };

/** What a page that leads the camera itself (the scrolling journey) asks for in each frame. */
export interface Led {
  shot: Shot;
  /** Seconds after midnight, today. More than a day's worth means tomorrow. */
  seconds?: number;
  puppet?: Puppet | null;
  /** How strongly the bus network glows, 0 to 1. */
  buses?: number;
  /** See `City.shift`. */
  shift?: { x: number; y: number };
}

/** Driven by hand: where it is, where it points (radians, 0 is north), and the road it is on. */
interface Hand {
  x: number;
  y: number;
  z: number;
  heading: number;
  slope: number;
  road: string;
}

interface Going {
  wheels: Exclude<Wheels, 'bus'>;
  to: { x: number; z: number };
  hand: Hand | null;
  path: Path;
  drive: Drive;
  metre: number;
  speed: number;
}

const still = () => typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;

export class City {
  readonly stage: Stage;
  terrain!: Terrain;
  roads!: Roads;
  metro!: Metro;
  buses: Buses | null = null;
  private tiles!: Tiles;
  private traffic!: Traffic;
  private landmarks!: Landmarks;
  private readonly shadows = new Shadows();
  private readonly sky = makeSky();
  private readonly mist = makeMist();
  private readonly rain = makeRain();
  /** What it is like outside right now. Shown only while the clock says now. */
  weather: { cloud: number; rain: number; code: number } | null = null;
  private readonly stop = new AbortController();
  private frame = 0;
  private last = 0;
  private clock = { sim: Date.now(), real: performance.now(), rate: 1 };
  private target: Shot = { x: 0, z: 600, up: 0, distance: 9000, turn: 0, tilt: 50 };
  private readonly look = new Vector3();
  private flying: { from: Shot; to: Shot; at: number; for: number; done?: () => void } | null =
    null;
  private train: string | null = null;
  private below = false;
  /** 1 while the camera stays low, under a metro line. */
  private low = 0;
  private onBus: RunningBus | null = null;
  private going: Going | null = null;
  view: View = 'beside';
  /** Turned by hand during a ride: degrees sideways, degrees down, and zoom. */
  readonly glance = { turn: 0, tilt: 0, zoom: 1 };
  private puppet: Puppet | null = null;
  /** What the visitor rides on the road, and how far its wheels have turned, in metres. */
  private own: Own | null = null;
  private readonly roll = { value: 0 };
  private readonly wheels: Record<'car' | 'auto' | 'bus', Mesh>;
  private shadowAt = { x: Infinity, z: 0, r: 0, sun: 0, time: 0 };
  private level = 2;
  private timing = { slow: 0, fast: 0, mean: 16, lowered: 0, skip: 90 };
  private readonly size = { w: 1, h: 1 };
  ready = false;
  /** Camera lag: higher follows faster. */
  private smoothShot: Shot = { ...this.target };
  onFrame: (s: FrameState) => void = () => {};
  onLost: () => void = () => {};
  paused = false;
  /** Takes over the camera and the clock. */
  director: ((dt: number) => Led | null) | null = null;
  /** Turns slowly around what it looks at, in degrees a second, while nothing else moves the camera. */
  spin = 0;
  /** Keeps the view of what the camera looks at free of houses and trees. Always on during rides. */
  clear = false;
  private cleared = 0;
  /** Moves the middle of the picture, as a share of its size, to leave room for text. */
  readonly shift = { x: 0, y: 0 };

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.stage = new Stage(canvas);
    this.level = still() ? 1 : 2;
    if (new URLSearchParams(location.search).has('level')) {
      this.level = Math.min(
        LEVELS.length - 1,
        Math.max(0, Number(new URLSearchParams(location.search).get('level'))),
      );
      this.timing.skip = Infinity;
    }
    this.stage.level = LEVELS[this.level]!;
    const vehicle = (g: BufferGeometry, colour: string) => {
      const ink = g.getAttribute('aInk');
      const c = new Color(colour).convertLinearToSRGB();
      for (let i = 0; i < ink.count; i += 1) {
        if (ink.getX(i) > 0.99 && ink.getY(i) < 0.01 && ink.getZ(i) > 0.99)
          ink.setXYZ(i, c.r, c.g, c.b);
      }
      const m = new Mesh(g, paintMaterial(this.roll));
      m.userData.shadow = solidShadow;
      m.visible = false;
      m.frustumCulled = false;
      this.stage.scene.add(m);
      return m;
    };
    this.wheels = {
      car: vehicle(hatch(), '#b3261e'),
      auto: vehicle(auto(), '#15803f'),
      bus: vehicle(bus(), '#2d6cb3'),
    };
    canvas.addEventListener('webglcontextlost', this.lost);
  }

  private readonly lost = (e: Event) => {
    e.preventDefault();
    cancelAnimationFrame(this.frame);
    this.onLost();
  };

  async start() {
    const signal = this.stop.signal;
    this.terrain = await Terrain.load(signal);
    const [land, roads, metro] = await Promise.all([
      makeLand(this.terrain, signal),
      Roads.load(this.terrain, signal),
      Metro.load(this.terrain, signal),
    ]);
    this.roads = roads;
    this.metro = metro;
    this.tiles = new Tiles(this.terrain, signal);
    this.tiles.onChange = () => {
      this.shadowAt.x = Infinity;
    };
    await this.tiles.start();
    this.traffic = new Traffic(roads);
    this.landmarks = new Landmarks(this.terrain);
    this.applyLevel();
    this.stage.scene.add(
      this.sky,
      this.terrain.group,
      land,
      roads.group,
      this.tiles.group,
      metro.group,
      metro.under,
      this.traffic.group,
      this.landmarks.group,
      this.mist.mesh,
      this.rain,
    );
    metro.under.visible = false;
    this.resize();
    this.ready = true;
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }

  async wakeBuses() {
    if (this.buses) return this.buses;
    const { Buses: B } = await import('./buses');
    const b = await B.load(this.terrain, this.stop.signal);
    this.buses ??= b;
    if (this.buses === b) this.stage.scene.add(b.group);
    return this.buses;
  }

  private applyLevel() {
    const l = LEVELS[this.level]!;
    this.stage.level = l;
    this.shadows.resize(l.shadow);
    this.shadowAt.x = Infinity;
    if (this.tiles) this.tiles.detail = { reach: l.reach, density: l.density, trees: l.trees };
    if (this.traffic) {
      this.traffic.size = l.traffic;
      this.traffic.near = l.close;
    }
  }

  resize() {
    const r = this.canvas.getBoundingClientRect();
    this.size.w = Math.max(2, r.width);
    this.size.h = Math.max(2, r.height);
    this.stage.resize(this.size.w, this.size.h);
    this.stage.camera.fov = this.size.w < this.size.h ? 52 : 38;
  }

  // --- time -------------------------------------------------------------------

  get ms() {
    return this.clock.sim + (performance.now() - this.clock.real) * this.clock.rate;
  }

  /** Runs the city's clock faster or slower. */
  setRate(rate: number) {
    this.clock = { sim: this.ms, real: performance.now(), rate };
  }

  get rate() {
    return this.clock.rate;
  }

  /** Jumps to a time of today, or back to this very minute. */
  setTime(seconds: number | null) {
    const now = Date.now();
    this.clock = {
      sim: seconds === null ? now : atSeconds(now, seconds),
      real: performance.now(),
      rate: seconds === null ? 1 : this.clock.rate,
    };
  }

  /** For still pictures: no houses that are still rising. */
  set instant(on: boolean) {
    this.tiles.instant = on;
  }

  /** Fetches the squares around a place before the camera gets there. */
  expect(at: { x: number; z: number } | null) {
    if (this.tiles) this.tiles.ahead = at;
  }

  setMoment(ms: number) {
    this.clock = { sim: ms, real: performance.now(), rate: this.clock.rate };
  }

  // --- camera ----------------------------------------------------------------

  get shot(): Readonly<Shot> {
    return this.target;
  }

  /** Sets the camera at once (hard) or lets it glide there. */
  setShot(shot: Shot, hard = false) {
    this.flying = null;
    this.target = { ...shot };
    if (hard) this.smoothShot = { ...shot };
  }

  fly(to: Shot, seconds?: number, done?: () => void) {
    const from = { ...this.smoothShot };
    const gap = Math.hypot(from.x - to.x, from.z - to.z);
    const time =
      seconds ??
      Math.min(
        6.5,
        1.6 +
          Math.log2(1 + gap / 300) * 0.55 +
          Math.abs(Math.log(from.distance / to.distance)) * 0.3,
      );
    this.flying = { from, to, at: performance.now(), for: time * 1000, ...(done ? { done } : {}) };
  }

  // --- rides -----------------------------------------------------------------

  board(key: string) {
    this.leave();
    this.train = key;
    this.view = 'beside';
  }

  trains(): readonly Train[] {
    return this.metro?.trains ?? [];
  }

  /** The train closest to a place, preferring one that still has far to go. */
  nearestTrain(x: number, z: number, line?: LineId) {
    let [best, score] = [null as Train | null, Infinity];
    for (const t of this.trains()) {
      if (line && t.line !== line) continue;
      const w = this.metro.where(t);
      if (!w.next) continue;
      const p = this.metro.pose(t.line, w.metre, w.dir);
      const left = Math.abs(this.metro.metreOf(t.line, w.to.id) - w.metre);
      const s =
        Math.hypot(p.x - x, p.z - z) + (left < 4000 ? 6000 : 0) + (p.underground ? 1500 : 0);
      if (s < score) [best, score] = [t, s];
    }
    return best;
  }

  async boardBus(x: number, z: number, wish?: string) {
    const buses = await this.wakeBuses();
    buses.active = true;
    buses.update(cityTime(this.ms), this.stage.camera);
    const found = buses.pick(x, z, cityTime(this.ms), wish);
    if (!found) return false;
    this.leave();
    buses.active = true;
    this.onBus = found;
    this.view = 'beside';
    return true;
  }

  /** Drives or walks along real roads. Returns the way, or null when there is none. */
  go(wheels: Exclude<Wheels, 'bus'>, from: { x: number; z: number }, to: { x: number; z: number }) {
    const drive = this.roads.drive(from, to);
    if (!drive) return null;
    this.leave();
    const points = smooth([...drive.points], wheels === 'walk' ? 4 : 7, 3);
    this.going = {
      wheels,
      to: { x: to.x, z: to.z },
      hand: null,
      drive,
      path: new Path(points),
      metre: 0,
      speed: 0,
    };
    this.view = wheels === 'walk' ? 'front' : 'beside';
    return drive;
  }

  /** Pedals and wheel, from -1 to 1. Anything but rest takes over the driving. */
  readonly pedals = { gas: 0, turn: 0 };

  /** True when the arrow keys can drive what the visitor is in. */
  get drives() {
    return this.going !== null;
  }

  press(gas: number, turn: number) {
    this.pedals.gas = gas;
    this.pedals.turn = turn;
    if (this.going && !this.going.hand && (gas || turn)) this.takeWheel();
  }

  /** From being driven to driving. */
  takeWheel() {
    const g = this.going;
    if (!g || g.hand) return;
    const p = this.puppetPose({ kind: g.wheels, path: g.path, metre: g.metre });
    const left = g.wheels === 'walk' ? 4.4 : 2;
    g.hand = {
      x: p.x + p.dz * left,
      y: p.y,
      z: p.z - p.dx * left,
      heading: Math.atan2(p.dx, -p.dz),
      slope: p.dy,
      road: this.roadAt(g),
    };
  }

  /** Back to being driven, from here to the same goal. */
  giveWheel() {
    const g = this.going;
    if (!g?.hand) return;
    const [{ wheels, to, speed }, view] = [g, this.view];
    const drive = this.roads.drive(g.hand, to);
    if (!drive) return;
    const points = smooth([...drive.points], wheels === 'walk' ? 4 : 7, 3);
    this.going = { wheels, to, hand: null, drive, path: new Path(points), metre: 0, speed };
    this.view = view;
  }

  private steer(g: Going, hand: Hand, dt: number): Pose {
    const { gas, turn } = this.pedals;
    const foot = g.wheels === 'walk';
    const [top, pull, back] = foot
      ? [2.4, 5, 1.4]
      : g.wheels === 'auto'
        ? [12, 3, 3]
        : [18, 4.2, 4];
    if (gas > 0) g.speed += pull * gas * dt * (1 - g.speed / top);
    else if (gas < 0) g.speed = Math.max(-back, g.speed - (g.speed > 0 ? 11 : 3) * dt * -gas);
    else g.speed *= Math.exp(-dt * (foot ? 6 : 0.55));
    if (Math.abs(g.speed) < 0.03 && gas === 0) g.speed = 0;
    // A car turns only while it rolls, and less sharply when it is fast.
    const grip = foot
      ? 1.9
      : Math.max(-1, Math.min(1, g.speed / 5)) * (1.5 / (1 + Math.abs(g.speed) / 11));
    hand.heading += turn * grip * dt;
    const [dx, dz] = [Math.sin(hand.heading), -Math.cos(hand.heading)];
    hand.x += dx * g.speed * dt;
    hand.z += dz * g.speed * dt;
    const road = this.roads.surface(hand.x, hand.z, hand.y);
    if (road) {
      const edge = foot ? road.half + 1.5 : Math.max(0.4, road.half - 1);
      if (road.off > edge) {
        // The kerb: slide along it, and lose some speed.
        const k = edge / road.off;
        hand.x = road.x + (hand.x - road.x) * k;
        hand.z = road.z + (hand.z - road.z) * k;
        if (!foot) g.speed *= Math.exp(-dt * 0.9);
      }
      const along = dx * road.dx + dz * road.dz;
      if (!foot && Math.abs(along) > 0.72 && turn === 0) {
        // With both hands off the wheel the car follows the bend.
        const way = Math.atan2(road.dx * Math.sign(along), -road.dz * Math.sign(along));
        const gap =
          ((((way - hand.heading) % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        hand.heading += gap * (1 - Math.exp(-dt * Math.min(3, Math.abs(g.speed) * 0.35)));
      }
      hand.y += (road.y - hand.y) * (1 - Math.exp(-dt * 9));
      hand.slope += (road.dy * along - hand.slope) * (1 - Math.exp(-dt * 6));
      if (road.name) hand.road = road.name;
    }
    return { x: hand.x, y: hand.y, z: hand.z, dx, dy: hand.slope, dz, underground: false };
  }

  leave() {
    const riding = this.train !== null || this.onBus !== null || this.going !== null;
    if (riding) {
      // Stay where the ride ended, looking the same way.
      const s = this.smoothShot;
      this.target = {
        ...s,
        up: Math.min(s.up, 30),
        distance: Math.max(s.distance, 420),
        tilt: Math.max(s.tilt, 34),
      };
    }
    this.train = null;
    this.onBus = null;
    this.going = null;
    this.pedals.gas = 0;
    this.pedals.turn = 0;
    this.glance.turn = 0;
    this.glance.tilt = 0;
    this.glance.zoom = 1;
    if (this.buses) this.buses.active = this.buses.show > 0.05;
  }

  get riding() {
    return this.train !== null || this.onBus !== null || this.going !== null;
  }

  /** Puts a vehicle on the road for the scrolling journey. */
  setPuppet(p: Puppet | null) {
    this.puppet = p;
  }

  /** Where the puppet is, for a camera that follows it. */
  puppetPose(p: Puppet): Pose {
    if (p.kind === 'metro') return this.metro.pose(p.line, p.metre, p.dir);
    const [a, b] = [
      p.path.point(p.metre - 2, { x: 0, y: 0, z: 0 }),
      p.path.point(p.metre + 3, { x: 0, y: 0, z: 0 }),
    ];
    const l = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) || 1;
    return {
      x: a.x,
      y: a.y,
      z: a.z,
      dx: (b.x - a.x) / l,
      dy: (b.y - a.y) / l,
      dz: (b.z - a.z) / l,
      underground: false,
    };
  }

  // --- drawing ---------------------------------------------------------------

  private moveWheels(
    kind: 'car' | 'auto' | 'bus',
    p: { x: number; y: number; z: number; dx: number; dy?: number; dz: number },
    left: number,
  ) {
    const m = this.wheels[kind];
    m.visible = true;
    const [x, z] = [p.x + p.dz * left, p.z - p.dx * left];
    if (this.own) this.roll.value += (x - this.own.x) * p.dx + (z - this.own.z) * p.dz;
    this.own = { x, y: p.y, z, dx: p.dx, dz: p.dz, speed: this.going?.speed ?? 8 };
    m.position.set(x, p.y + 0.12, z);
    m.rotation.order = 'YXZ';
    m.rotation.y = Math.atan2(-p.dx, -p.dz);
    m.rotation.x = Math.asin(Math.max(-0.3, Math.min(0.3, p.dy ?? 0)));
  }

  private rideCamera(
    p: Pose,
    size: {
      near: number;
      side: number;
      tilt: number;
      lift: number;
      front: number;
      eye: number;
      /** How far back the camera stays when a metro line runs overhead. */
      under?: number;
    },
    dt: number,
  ): Shot | null {
    const heading = (Math.atan2(p.dx, -p.dz) * 180) / Math.PI;
    const g = this.glance;
    const { camera } = this.stage;
    if (this.view === 'beside') {
      // Below a metro line the camera goes low, right behind, so that the deck doesn't come in between.
      let low = 0;
      if (size.under) {
        const a = ((heading + size.side + g.turn) * Math.PI) / 180;
        const back = size.near * g.zoom * 0.9;
        const near = Math.min(
          this.metro.overhead(p.x, p.z),
          this.metro.overhead(p.x - Math.sin(a) * back, p.z + Math.cos(a) * back),
        );
        low = 1 - smoothstep(16, 30, near);
      }
      this.low += (low - this.low) * (1 - Math.exp(-dt * 1.8));
      low = this.low;
      const lift = p.underground ? 0 : lerp(size.lift * g.zoom, 0.6, low);
      const shot: Shot = {
        x: p.x,
        z: p.z,
        up: p.y - this.terrain.height(p.x, p.z) + size.eye + lift,
        distance: p.underground
          ? 15 * g.zoom
          : lerp(size.near, size.under ?? size.near, low) * lerp(g.zoom, Math.min(1, g.zoom), low),
        turn: heading + (p.underground ? 8 : lerp(size.side, 2, low)) + g.turn,
        tilt: p.underground ? 4 + g.tilt : lerp(size.tilt + g.tilt, 7 + Math.min(4, g.tilt), low),
      };
      // Going into or out of a tunnel is a cut, or the camera would drift through the rock.
      const cut = p.underground !== this.below;
      this.below = p.underground;
      const k = cut ? 1 : 1 - Math.exp(-dt * 2.6);
      const s = this.smoothShot;
      // Stay locked to the vehicle but let the camera swing round softly.
      const jump = Math.hypot(s.x - shot.x, s.z - shot.z) > 400;
      const turn = ((((shot.turn - s.turn) % 360) + 540) % 360) - 180;
      return {
        x: lerp(s.x, shot.x, jump ? k : 1),
        z: lerp(s.z, shot.z, jump ? k : 1),
        up: lerp(s.up, shot.up, k),
        distance: lerp(s.distance, shot.distance, k),
        turn: s.turn + turn * k,
        tilt: lerp(s.tilt, shot.tilt, k),
      };
    }
    const side = this.view === 'window';
    const ahead = side ? 8 : size.front;
    const out = side ? 1.72 : 0;
    camera.position.set(
      p.x + p.dx * ahead + p.dz * out,
      p.y + p.dy * ahead + size.eye + (side && size.near > 50 ? 0.5 : 0),
      p.z + p.dz * ahead - p.dx * out,
    );
    const yaw = ((heading + (side ? -90 : 0) + g.turn) * Math.PI) / 180;
    const pitch = ((-(side ? 1 : 2) - g.tilt) * Math.PI) / 180;
    this.look.set(
      camera.position.x + Math.sin(yaw) * Math.cos(pitch),
      camera.position.y + Math.sin(pitch) + (side ? 0 : p.dy),
      camera.position.z - Math.cos(yaw) * Math.cos(pitch),
    );
    camera.up.set(0, 1, 0);
    camera.lookAt(this.look);
    this.smoothShot = {
      x: p.x,
      z: p.z,
      up: p.y - this.terrain.height(p.x, p.z),
      distance: size.near,
      turn: heading + size.side,
      tilt: size.tilt,
    };
    return null;
  }

  private place(shot: Shot) {
    const { camera } = this.stage;
    const { w, h } = this.size;
    if (this.shift.x || this.shift.y)
      camera.setViewOffset(w, h, -this.shift.x * w, this.shift.y * h, w, h);
    else if (camera.view?.enabled) camera.clearViewOffset();
    const ground = this.terrain.height(shot.x, shot.z);
    const [turn, tilt] = [(shot.turn * Math.PI) / 180, (Math.min(89.5, shot.tilt) * Math.PI) / 180];
    this.look.set(shot.x, ground + shot.up, shot.z);
    camera.position.set(
      shot.x - Math.sin(turn) * Math.cos(tilt) * shot.distance,
      ground + shot.up + Math.sin(tilt) * shot.distance,
      shot.z + Math.cos(turn) * Math.cos(tilt) * shot.distance,
    );
    if (shot.up > -4) {
      const floor = this.terrain.height(camera.position.x, camera.position.z) + 2.5;
      if (camera.position.y < floor) camera.position.y = floor;
    }
    camera.up.set(0, 1, 0);
    camera.lookAt(this.look);
    // The line of sight ends a little before the thing itself, on the ground.
    const room = Math.min(90, Math.max(7, shot.distance * 0.2));
    const [fx, fz] = [shot.x - Math.sin(turn) * room, shot.z + Math.cos(turn) * room];
    env.uEye.value.copy(camera.position);
    env.uAim.value.set(fx, Math.min(this.look.y, this.terrain.height(fx, fz)), fz);
    env.uMark.value.set(this.look.x, this.look.y, this.look.z, room);
    env.uClear.value = shot.up < -4 ? 0 : this.cleared * (1 - smoothstep(900, 2400, shot.distance));
  }

  private readonly tick = (now: number) => {
    this.frame = requestAnimationFrame(this.tick);
    if (this.paused) {
      this.last = now;
      return;
    }
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.measure(now - this.last);
    this.last = now;
    this.draw(dt);
  };

  /** Draws one picture. Called every frame, and by the tool that takes the still pictures. */
  draw(dt: number) {
    const led = this.director?.(dt) ?? null;
    if (led) {
      if (led.seconds !== undefined) this.setTime(led.seconds);
      this.puppet = led.puppet ?? null;
      if (led.shift) Object.assign(this.shift, led.shift);
      if (this.buses) {
        this.buses.show = led.buses ?? 0;
        this.buses.active = this.buses.show > 0.02;
      }
      this.flying = null;
      this.target = { ...led.shot };
      this.smoothShot = { ...led.shot };
    }
    const ms = this.ms;
    const time = cityTime(ms);
    const hour = time.seconds / 3600;
    const sun = sunAt(ms);
    env.uTime.value += dt;
    const live = this.weather && Math.abs(ms - Date.now()) < 90_000 ? this.weather : null;
    const ease = 1 - Math.exp(-dt * 1.2);
    const wet = live && live.code >= 51 ? Math.min(1, 0.35 + live.rain * 0.5) : 0;
    env.uCloud.value += ((live?.cloud ?? 0.18) - env.uCloud.value) * ease;
    env.uRain.value += (wet - env.uRain.value) * ease;
    setSun(sun, hour, time.month + (time.day - 1) / 31);
    this.metro.update(
      time,
      this.stage.camera.position,
      this.puppet?.kind === 'metro' ? this.puppet : null,
    );
    for (const m of Object.values(this.wheels)) m.visible = false;
    env.uOpen.value.set(1e6, 0);
    if (!this.going && !(this.puppet && this.puppet.kind !== 'metro')) this.own = null;

    let ride: Ride | null = null;
    let shot: Shot | null = null;
    const train = this.train ? this.metro.trains.find((t) => t.key === this.train) : undefined;
    if (this.train && !train) this.leave();
    if (train) {
      const w = this.metro.where(train);
      const pose = this.metro.pose(train.line, w.metre, w.dir);
      ride = {
        kind: 'metro',
        key: train.key,
        line: train.line,
        station: w.from,
        next: w.next,
        to: w.to,
        stopped: train.stopped,
        speed: 0,
        underground: pose.underground,
      };
      shot = this.rideCamera(
        pose,
        { near: 112, side: 38, tilt: 14, lift: 8, front: 66.4, eye: 2.55 },
        dt,
      );
      env.uOpen.value.set(pose.y + 4, 0);
      const near = train.along < 0.4 || !w.next ? w.from : w.next;
      this.metro.sign(near.id, train.line);
    } else if (this.onBus && this.buses) {
      const { pose, info } = this.buses.ride(this.onBus, time);
      ride = { kind: 'bus', ...info, speed: 0 };
      this.own = { ...pose, speed: info.length / Math.max(60, info.seconds) };
      env.uOpen.value.set(1e6, 7);
      shot = this.rideCamera(
        { ...pose, dy: 0, underground: false },
        { near: 34, side: 20, tilt: 14, lift: 4, front: 6.3, eye: 2.4, under: 21 },
        dt,
      );
      if (info.metre >= info.length - 5) this.leave();
    } else if (this.going) {
      const g = this.going;
      let pose: Pose;
      let left = g.path.length - g.metre;
      if (g.hand) {
        pose = this.steer(g, g.hand, dt);
        left = Math.hypot(g.to.x - pose.x, g.to.z - pose.z);
      } else pose = this.cruise(g, left, dt);
      env.uOpen.value.set(1e6, 6);
      if (g.wheels !== 'walk') this.moveWheels(g.wheels, pose, 0);
      ride = {
        kind: g.wheels,
        metre: g.metre,
        length: g.path.length,
        speed: (Math.abs(g.speed) / (g.hand ? 1 : this.clock.rate)) * 3.6,
        road: g.hand?.road ?? this.roadAt(g),
        done: left < (g.hand ? 70 : 3),
        hand: g.hand !== null,
        away: left,
      };
      shot = this.rideCamera(
        pose,
        g.wheels === 'walk'
          ? { near: 9, side: 0, tilt: 15, lift: 0, front: 0, eye: 1.65 }
          : {
              near: g.wheels === 'auto' ? 16 : 20,
              side: 12,
              tilt: 13,
              lift: 2.2,
              under: g.wheels === 'auto' ? 12 : 14,
              front: 0.6,
              eye: g.wheels === 'auto' ? 1.5 : 1.25,
            },
        dt,
      );
    } else {
      if (this.puppet?.kind === 'metro') {
        const pose = this.puppetPose(this.puppet);
        if (!pose.underground) env.uOpen.value.set(pose.y + 4, 0);
      } else if (this.puppet && this.puppet.kind !== 'walk') {
        this.moveWheels(this.puppet.kind, this.puppetPose(this.puppet), 2);
        env.uOpen.value.set(1e6, 6);
      }
      if (this.flying) {
        const f = this.flying;
        const t = Math.min(1, (performance.now() - f.at) / f.for);
        this.smoothShot = flight(f.from, f.to, t);
        this.target = { ...f.to };
        if (t >= 1) {
          this.flying = null;
          f.done?.();
        }
      } else {
        this.target.turn += this.spin * dt;
        const k = 1 - Math.exp(-dt * 9);
        const [s, t] = [this.smoothShot, this.target];
        const turn = ((((t.turn - s.turn) % 360) + 540) % 360) - 180;
        this.smoothShot = {
          x: lerp(s.x, t.x, k),
          z: lerp(s.z, t.z, k),
          up: lerp(s.up, t.up, k),
          distance: Math.exp(lerp(Math.log(s.distance), Math.log(t.distance), k)),
          turn: s.turn + turn * k,
          tilt: lerp(s.tilt, t.tilt, k),
        };
      }
      shot = this.smoothShot;
      this.metro.sign(null);
    }
    const wish = ride ? this.view === 'beside' : Boolean(led) || this.clear;
    this.cleared += (Number(wish) - this.cleared) * (1 - Math.exp(-dt * 3.2));
    if (shot) {
      this.smoothShot = shot;
      this.place(shot);
    } else env.uClear.value = 0;
    this.compose(ride?.kind === 'metro' && ride.underground, hour, dt);
    this.onFrame({
      time,
      ms,
      trains: this.metro.trains.length,
      buses: this.buses?.count ?? 0,
      ride,
      shot: this.smoothShot,
      sun: sun.altitude,
    });
  }

  /** Along the planned way: slower in bends and near the end. */
  private cruise(g: Going, left: number, dt: number): Pose {
    const top = (g.wheels === 'walk' ? 1.5 : g.wheels === 'auto' ? 9 : 12) * this.clock.rate;
    const a = g.path.point(g.metre, { x: 0, y: 0, z: 0 });
    const b = g.path.point(g.metre + 12, { x: 0, y: 0, z: 0 });
    const c = g.path.point(g.metre + 26, { x: 0, y: 0, z: 0 });
    const bend = Math.abs(
      ((Math.atan2(c.x - b.x, c.z - b.z) - Math.atan2(b.x - a.x, b.z - a.z) + Math.PI * 3) %
        (Math.PI * 2)) -
        Math.PI,
    );
    const wish = Math.min(top * (1 - Math.min(0.72, bend * 0.9)), Math.max(0, left * 0.6));
    g.speed += (wish - g.speed) * (1 - Math.exp(-dt * 1.4));
    g.metre = Math.min(g.path.length, g.metre + g.speed * dt);
    const pose = this.puppetPose({ kind: g.wheels, path: g.path, metre: g.metre });
    // Keep left.
    const side = g.wheels === 'walk' ? 4.4 : 2;
    pose.x += pose.dz * side;
    pose.z -= pose.dx * side;
    return pose;
  }

  private roadAt(g: Going) {
    const i = Math.floor((g.metre / g.path.length) * g.drive.names.length);
    return g.drive.names[Math.min(g.drive.names.length - 1, i)] ?? '';
  }

  private compose(below: boolean | undefined, hour: number, dt: number) {
    const { camera, scene } = this.stage;
    const e = camera.position;
    const ground = this.terrain.height(e.x, e.z);
    const under = Boolean(below) || e.y < ground - 4;
    for (const o of scene.children)
      o.visible =
        o === this.metro.under
          ? under
          : !under || Object.values(this.wheels).includes(o as Mesh)
            ? o.visible || o !== this.metro.under
            : false;
    this.sky.visible = !under;
    this.rain.visible = !under && env.uRain.value > 0.02 && e.y - ground < 1500;
    env.uDeep.value = Number(under);
    for (const o of [
      this.terrain.group,
      this.roads.group,
      this.tiles.group,
      this.traffic.group,
      this.landmarks.group,
    ])
      o.visible = !under;
    // Trains live in the same group as the viaducts, and they run below ground as well.
    this.metro.group.visible = true;
    this.mist.update(hour, env.uMonth.value, this.look.x, this.look.z);
    if (under) this.mist.mesh.visible = false;
    const height = Math.max(2, e.y - ground);
    camera.near = under ? 0.3 : Math.min(60, Math.max(0.4, height * 0.03));
    camera.far = under ? 900 : 42_000 + height * 6;
    // Haze closes in near the ground and opens up from above.
    env.uFog.value = 1 / (17_000 + Math.min(52_000, height * 4.6));
    this.stage.soften = under
      ? 0
      : Math.min(0.34, Math.max(0, (height - 160) / 2200)) *
        Math.min(1, 5000 / Math.max(5000, height));
    this.metro.showLines(under ? 0 : Math.min(1, Math.max(0, (height - 700) / 1500)));
    if (!under) {
      this.tiles.update(camera, this.look.x, this.look.z);
      this.traffic.update(
        this.look.x * 0.6 + e.x * 0.4,
        this.look.z * 0.6 + e.z * 0.4,
        height,
        dt * Math.min(3, this.clock.rate),
        hour,
        e,
        this.own,
      );
      this.landmarks.next(this.look.x, this.look.z);
      if (this.buses) this.buses.update(cityTime(this.ms), camera);
      this.shade(height);
    } else env.uShadowOn.value = 0;
    this.stage.render();
  }

  private shade(height: number) {
    if (this.stage.level.shadow === 0) return;
    const e = this.stage.camera.position;
    const reach = Math.min(
      3200,
      Math.max(150, Math.min(height * 2.1, e.distanceTo(this.look) * 1.1)),
    );
    const s = this.shadowAt;
    // Look at the ground in front of the camera, not at its feet.
    const ahead = Math.min(
      1,
      (reach * 0.55) / Math.max(1, Math.hypot(this.look.x - e.x, this.look.z - e.z)),
    );
    const x = lerp(e.x, this.look.x, Math.max(ahead, 0.35));
    const z = lerp(e.z, this.look.z, Math.max(ahead, 0.35));
    const moved =
      Math.hypot(x - s.x, z - s.z) > reach * 0.12 ||
      Math.abs(reach / s.r - 1) > 0.18 ||
      Math.abs(env.uSun.value.y - s.sun) > 0.004;
    const now = performance.now();
    // Moving trains and cars need fresh shadows too, but only close by.
    if (!moved && !(reach < 900 && now - s.time > 50)) return;
    this.shadowAt = { x, z, r: reach, sun: env.uSun.value.y, time: now };
    this.shadows.render(
      this.stage.renderer,
      this.stage.scene,
      new Vector3(x, this.terrain.height(x, z), z),
      reach,
    );
  }

  /** Lowers the detail when frames are slow, and raises it again when there is time to spare. */
  private measure(ms: number) {
    const t = this.timing;
    if (t.skip > 0) {
      t.skip -= 1;
      return;
    }
    if (ms > 250) return;
    t.mean += (ms - t.mean) * 0.06;
    t.slow = t.mean > 26 ? t.slow + ms : 0;
    t.fast = t.mean < 12.5 ? t.fast + ms : 0;
    const change = (by: number) => {
      this.level = Math.min(LEVELS.length - 1, Math.max(0, this.level + by));
      this.applyLevel();
      this.resize();
      t.slow = 0;
      t.fast = 0;
      t.skip = 50;
      t.mean = 17;
    };
    if (t.slow > 1400 && this.level > 0) {
      t.lowered = performance.now();
      change(-1);
    } else if (
      t.fast > 5000 &&
      this.level < LEVELS.length - 1 &&
      performance.now() - t.lowered > 40_000
    )
      change(1);
  }

  /** Metres between the camera and the ground below it. */
  get height() {
    const e = this.stage.camera.position;
    return e.y - this.terrain.height(e.x, e.z);
  }

  get detailLevel() {
    return this.level;
  }

  /** True when the squares around the view have arrived. */
  settled() {
    const e = this.stage.camera.position;
    const height = e.y - this.terrain.height(e.x, e.z);
    return (
      !this.tiles.busy &&
      (height > 6000 ||
        this.tiles.ready(this.look.x, this.look.z, Math.min(2400, height * 2 + 300)))
    );
  }

  /** Where a point in the city appears on screen, in CSS pixels. Null when it is behind the camera. */
  project(x: number, up: number, z: number): { x: number; y: number; far: number } | null {
    const v = new Vector3(x, this.terrain.height(x, z) + up, z);
    const far = v.distanceTo(this.stage.camera.position);
    v.project(this.stage.camera);
    if (v.z > 1 || v.z < -1) return null;
    return { x: (v.x * 0.5 + 0.5) * this.size.w, y: (0.5 - v.y * 0.5) * this.size.h, far };
  }

  /** The train drawn closest to a point on screen. */
  trainAt(px: number, py: number, within = 34): string | null {
    let [best, d] = [null as string | null, within];
    for (const t of this.trains()) {
      const w = this.metro.where(t);
      const p = this.metro.pose(t.line, w.metre, w.dir);
      if (p.underground) continue;
      const s = this.project(p.x, p.y - this.terrain.height(p.x, p.z) + 2, p.z);
      if (!s) continue;
      const e = Math.hypot(s.x - px, s.y - py);
      if (e < d) [best, d] = [t.key, e];
    }
    return best;
  }

  /** The point on the ground under a point on screen. */
  groundAt(px: number, py: number): { x: number; z: number } | null {
    const { camera } = this.stage;
    const v = new Vector3((px / this.size.w) * 2 - 1, 1 - (py / this.size.h) * 2, 0.5)
      .unproject(camera)
      .sub(camera.position)
      .normalize();
    if (v.y > -0.02) return null;
    let t = (this.terrain.height(this.look.x, this.look.z) - camera.position.y) / v.y;
    for (let i = 0; i < 6; i += 1) {
      const [x, z] = [camera.position.x + v.x * t, camera.position.z + v.z * t];
      t = (this.terrain.height(x, z) - camera.position.y) / v.y;
    }
    return { x: camera.position.x + v.x * t, z: camera.position.z + v.z * t };
  }

  dispose() {
    this.stop.abort();
    cancelAnimationFrame(this.frame);
    this.canvas.removeEventListener('webglcontextlost', this.lost);
    this.tiles?.dispose();
    this.shadows.dispose();
    this.stage.dispose();
  }
}
