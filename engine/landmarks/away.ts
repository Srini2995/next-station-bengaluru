import { Solid } from '../solid';

type V3 = readonly [number, number, number];

/** Two places outside the city that are not drawn on the map yet. What stands where is an example, not a survey. */

/** How far everything goes down into the ground, because the land here slopes. */
const D = 10;

const tree = (s: Solid, x: number, z: number, r: number, colour = '#4f7a36') =>
  s
    .ink('#6b5138')
    .cylinder(x, -D, z, 0.35, r + D + 0.4, 6, 0.25)
    .ink(colour)
    .dome(x, r * 0.75, z, r, r * 0.95, 9, 5)
    .dome(x + r * 0.5, r * 0.6, z + r * 0.35, r * 0.7, r * 0.75, 8, 4)
    .dome(x - r * 0.45, r * 0.7, z - r * 0.3, r * 0.72, r * 0.7, 8, 4);

/** A square beam between two points. */
function beam(s: Solid, a: V3, b: V3, w: number) {
  const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const l = Math.hypot(dx, dy, dz) || 1;
  const flat = Math.hypot(dx, dz);
  // Two directions across the beam.
  const side: V3 = flat > 1e-4 ? [-dz / flat, 0, dx / flat] : [1, 0, 0];
  const up: V3 = [
    (dy * side[2] - dz * side[1]) / l,
    (dz * side[0] - dx * side[2]) / l,
    (dx * side[1] - dy * side[0]) / l,
  ];
  const at = (p: V3, i: number, j: number): V3 => [
    p[0] + ((side[0] * i + up[0] * j) * w) / 2,
    p[1] + ((side[1] * i + up[1] * j) * w) / 2,
    p[2] + ((side[2] * i + up[2] * j) * w) / 2,
  ];
  const ring = [
    [1, 1],
    [-1, 1],
    [-1, -1],
    [1, -1],
  ] as const;
  for (const [k, [i, j]] of ring.entries()) {
    const [m, n] = ring[(k + 1) % 4]!;
    s.quad(at(a, i, j), at(a, m, n), at(b, m, n), at(b, i, j));
    s.quad(at(a, m, n), at(a, i, j), at(b, i, j), at(b, m, n));
  }
}

/** Wonderla: a giant wheel, a roller coaster, a drop tower and pools. */
export function wonderla() {
  const s = new Solid();
  const bright = ['#e8432f', '#f3b21b', '#2f8fd0', '#3aa655', '#d84c93', '#f07c22'];

  // The giant wheel, facing +z.
  const [hub, r] = [27, 23];
  s.at(-38, 0, 14, 18, () => {
    s.ink('#e9ecec');
    for (const z of [-3, 3])
      for (const k of [-1, 1]) beam(s, [k * 11, -D, z * 1.5], [0, hub, z], 0.9);
    beam(s, [0, hub, -3.6], [0, hub, 3.6], 1.5);
    for (let i = 0; i < 24; i += 1) {
      const [a, b] = [(i / 24) * Math.PI * 2, ((i + 1) / 24) * Math.PI * 2];
      const on = (t: number, q: number, z: number): V3 => [
        Math.cos(t) * q,
        hub + Math.sin(t) * q,
        z,
      ];
      s.ink('#d33f2e', 0.5);
      for (const z of [-1.5, 1.5]) beam(s, on(a, r, z), on(b, r, z), 0.55);
      s.ink('#f4f4f2', 0.25);
      if (i % 2 === 0) for (const z of [-1.5, 1.5]) beam(s, [0, hub, z], on(a, r, z), 0.26);
      if (i % 2 === 0) {
        const [x, y] = [Math.cos(a) * r, hub + Math.sin(a) * r];
        s.ink(bright[(i / 2) % bright.length]!, 0.3)
          .cylinder(x, y - 3.1, 0, 1.5, 1.5, 10)
          .cylinder(x, y - 0.6, 0, 1.7, 0.5, 10, 0.3);
      }
    }
  });

  // The roller coaster: one closed line, high at the back, with two smaller hills.
  const track = (t: number): V3 => {
    const a = t * Math.PI * 2;
    return [
      26 + Math.cos(a) * 34 + Math.cos(a * 2) * 5,
      10 + Math.sin(a * 2 - 0.9) * 5.5 + Math.max(0, Math.cos(a - 4.3)) ** 3 * 17,
      -26 + Math.sin(a) * 19 + Math.sin(a * 3) * 3,
    ];
  };
  const n = 84;
  for (let i = 0; i < n; i += 1) {
    const [p, q] = [track(i / n), track((i + 1) / n)];
    const [dx, dz] = [q[0] - p[0], q[2] - p[2]];
    const l = Math.hypot(dx, dz) || 1;
    const [ox, oz] = [(-dz / l) * 0.8, (dx / l) * 0.8];
    s.ink('#f3b21b');
    for (const k of [-1, 1])
      beam(s, [p[0] + ox * k, p[1], p[2] + oz * k], [q[0] + ox * k, q[1], q[2] + oz * k], 0.34);
    s.ink('#e8432f');
    beam(s, [p[0], p[1] - 0.7, p[2]], [q[0], q[1] - 0.7, q[2]], 0.6);
    if (i % 4 === 0) {
      s.ink('#f1f2f0');
      for (const k of [-1, 1])
        beam(s, [p[0] + ox * k * 3, -D, p[2] + oz * k * 3], [p[0], p[1] - 0.9, p[2]], 0.34);
    }
  }
  for (let i = 0; i < 5; i += 1) {
    const [p, q] = [track(0.2 + i * 0.016), track(0.21 + i * 0.016)];
    const turn = (-Math.atan2(q[2] - p[2], q[0] - p[0]) * 180) / Math.PI;
    s.at(p[0], p[1] + 0.2, p[2], turn, () =>
      s.ink('#2f6fc0').box(0, 0, 0, 2.6, 1, 1.6).ink('#20262b').box(0.2, 1, 0, 1.2, 0.8, 1.2),
    );
  }

  // The drop tower.
  s.ink('#eceeee')
    .cylinder(-4, -D, -44, 1.5, 44 + D, 10)
    .ink('#d84c93', 0.5);
  for (let i = 0; i < 6; i += 1) s.cylinder(-4, 4 + i * 6.4, -44, 1.7, 1.5, 10);
  s.ink('#2f8fd0', 0.3)
    .cylinder(-4, 24, -44, 4.2, 2, 14)
    .ink('#f3b21b', 0.6)
    .cylinder(-4, 43, -44, 3, 1.4, 12, 0.6);

  // Pools, slides and a pavilion.
  const pool = (x: number, z: number, a: number, b: number) =>
    s.at(
      x,
      0,
      z,
      0,
      () =>
        s
          .ink('#e6ddc8')
          .cylinder(0, -D, 0, 1, D + 0.5, 30)
          .ink('#37b3cf')
          .cylinder(0, 0.5, 0, 0.9, 0.12, 30),
      [a, 1, b],
    );
  pool(28, 26, 21, 13);
  pool(-6, 40, 12, 9);
  for (const [k, colour] of ['#e8432f', '#f3b21b', '#3aa655'].entries()) {
    s.ink(colour);
    let last: V3 = [46, 13, 4 + k * 3];
    for (let i = 1; i <= 16; i += 1) {
      const t = i / 16;
      const next: V3 = [46 - t * 15, 13 - 12 * t, 4 + k * 3 + t * 13 + Math.sin(t * 7 + k) * 3];
      beam(s, last, next, 1.3);
      last = next;
    }
  }
  s.ink('#cfd6d6')
    .box(48, -D, 7, 6, 12.6 + D, 10)
    .ink('#e8432f')
    .gable(48, 12.6, 7, 7.4, 3.4, 11.4);
  for (let i = 0; i < 7; i += 1) {
    const [x, z] = [-30 + i * 9, 58 + (i % 2) * 5];
    s.ink('#f2efe6')
      .cylinder(x, -D, z, 2.6, 2.6 + D, 10)
      .ink(bright[i % bright.length]!)
      .cylinder(x, 2.6, z, 3.6, 2.8, 10, 0.1);
  }
  for (let i = 0; i < 46; i += 1) {
    const a = i * 2.399;
    const q = 52 + ((i * 37) % 24);
    tree(
      s,
      Math.cos(a) * q * 1.15,
      Math.sin(a) * q * 0.95,
      3 + ((i * 13) % 5) * 0.5,
      i % 3 ? '#4f7a36' : '#668f43',
    );
  }
  return s.geometry();
}

/** Nrityagram: a small village of stone and thatch among trees, with an open-air theatre and a temple of mud. */
export function nrityagram() {
  const s = new Solid();
  const [stone, mud, thatch] = ['#b08f6c', '#b5714a', '#a98a4f'];
  const cottage = (x: number, z: number, turn: number, w: number, d: number) =>
    s.at(x, 0, z, turn, () => {
      s.ink(stone)
        .box(0, -D, 0, w, 3 + D, d)
        .ink(thatch)
        .gable(0, 2.9, 0, w + 2.4, d * 0.62, d + 2.8)
        .ink('#3a2a1e', 0.5)
        .panes('front', d / 2 + 0.05, -w / 2 + 1, w / 2 - 1, 3, 0.5, 1.2, 1.9);
      for (let i = 0; i < 4; i += 1)
        s.ink('#8a6f54').cylinder(-w / 2 + 0.5 + (i * (w - 1)) / 3, -D, d / 2 + 1, 0.2, 2.9 + D, 6);
    });
  for (const [x, z, turn, w, d] of [
    [-34, -14, 24, 13, 8],
    [-22, -32, 50, 11, 7],
    [2, -38, 84, 12, 8],
    [26, -30, -40, 13, 8],
    [38, -8, -72, 11, 7],
    [-40, 12, -12, 10, 7],
    [34, 16, 66, 12, 7],
  ] as const)
    cottage(x, z, turn, w, d);

  // The theatre: steps of stone around a round stage.
  s.ink('#c2a077').cylinder(0, -D, 6, 7.5, D + 0.4, 28);
  for (let i = 0; i < 6; i += 1) {
    const [q, h] = [10 + i * 1.5, 0.5 + i * 0.55];
    for (let k = 0; k < 18; k += 1) {
      const a = Math.PI * (0.06 + (k / 18) * 0.88);
      const b = Math.PI * (0.06 + ((k + 1) / 18) * 0.88);
      const at = (t: number, p: number, y: number): V3 => [Math.cos(t) * p, y, 6 + Math.sin(t) * p];
      s.ink(i % 2 ? '#b39a7c' : '#a68c6e')
        .quad(at(b, q, h), at(a, q, h), at(a, q + 1.6, h), at(b, q + 1.6, h))
        .quad(at(a, q, h), at(b, q, h), at(b, q, -D), at(a, q, -D))
        .quad(at(b, q + 1.6, h), at(a, q + 1.6, h), at(a, q + 1.6, -D), at(b, q + 1.6, -D));
    }
  }
  // The temple, in the shape of Odisha's: a curved tower with a ribbed stone on top.
  s.at(0, 0, -15, 0, () =>
    s
      .ink('#9a6a48')
      .box(0, -D, 0, 9, 1 + D, 9)
      .ink(mud)
      .box(0, 1, 0, 5.6, 3.6, 5.6)
      .lathe(
        0,
        4.6,
        0,
        [
          [3.4, 0],
          [3.3, 2],
          [2.9, 4.4],
          [2.2, 6.4],
          [1.4, 7.4],
        ],
        12,
      )
      .ink('#8f5537')
      .cylinder(0, 12, 0, 1.9, 0.9, 16)
      .dome(0, 12.9, 0, 1.1, 0.8, 12, 4)
      .ink('#2e1c14')
      .panes('front', 2.85, -1.2, 1.2, 1, 1.1, 1.5, 2.7),
  );
  for (let i = 0; i < 60; i += 1) {
    const a = i * 2.399;
    const q = 27 + ((i * 29) % 46);
    const [x, z] = [Math.cos(a) * q, Math.sin(a) * q * 0.9 - 6];
    if (Math.hypot(x, z - 6) < 23 || (z > 20 && Math.abs(x) < 8)) continue;
    tree(
      s,
      x,
      z,
      2.6 + ((i * 17) % 6) * 0.5,
      i % 4 === 1 ? '#7c9a4b' : i % 3 ? '#4c7536' : '#5d8a3d',
    );
  }
  return s.geometry();
}
