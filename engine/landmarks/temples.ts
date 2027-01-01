import { Solid } from '../solid';

const STONE = '#b7aa94';
const LIGHT = '#cdc1ab';

/** A southern gateway tower: storeys that get smaller, crowned by a barrel roof with a row of pots. The gate looks along z. */
export function gopura(
  s: Solid,
  x: number,
  z: number,
  w: number,
  d: number,
  tiers: number,
  base: number,
  colours: readonly string[],
  gold = '#d0a640',
) {
  s.ink(STONE)
    .box(x, 0, z, w, base, d)
    .ink(LIGHT)
    .box(x, base, z, w + 1, 0.5, d + 1, true);
  s.ink('#3b2c20')
    .panes('front', z + d / 2 + 0.05, x, x, 1, 0, w * 0.26, base * 0.78)
    .panes('back', z - d / 2 - 0.05, x, x, 1, 0, w * 0.26, base * 0.78);
  let [y, a, b] = [base + 0.5, w * 0.94, d * 0.9];
  for (let i = 0; i < tiers; i += 1) {
    const h = w * 0.27 * 0.93 ** i;
    s.ink(colours[i % colours.length]!)
      .taper(x, y, z, a, h, b, a * 0.91, b * 0.9)
      .ink(colours[(i + 1) % colours.length]!)
      .box(x, y + h, z, a * 0.95, h * 0.13, b * 0.95, true);
    // little shrines standing along each storey
    const n = Math.max(3, 7 - i);
    for (const k of [-1, 1])
      s.ink(colours[(i + 2) % colours.length]!).row(
        n,
        [x - a * 0.42, y + h * 0.12, z + k * b * 0.48],
        [x + a * 0.42, y + h * 0.12, z + k * b * 0.48],
        (px, py, pz) =>
          s
            .box(px, py, pz, (a / n) * 0.52, h * 0.5, b * 0.12)
            .dome(px, py + h * 0.5, pz, (a / n) * 0.26, h * 0.26, 6, 3),
      );
    s.ink('#3b2c20')
      .panes('front', z + b * 0.47 + 0.03, x, x, 1, y + h * 0.1, a * 0.1, h * 0.6)
      .panes('back', z - b * 0.47 - 0.03, x, x, 1, y + h * 0.1, a * 0.1, h * 0.6);
    y += h * 1.13;
    a *= 0.87;
    b *= 0.85;
  }
  const r = b * 0.56;
  s.ink(colours[0]!);
  for (let i = 0; i < 8; i += 1) {
    const [t, u] = [(Math.PI * i) / 8, (Math.PI * (i + 1)) / 8];
    s.quad(
      [x - a / 2, y + Math.sin(t) * r * 1.25, z + Math.cos(t) * r],
      [x + a / 2, y + Math.sin(t) * r * 1.25, z + Math.cos(t) * r],
      [x + a / 2, y + Math.sin(u) * r * 1.25, z + Math.cos(u) * r],
      [x - a / 2, y + Math.sin(u) * r * 1.25, z + Math.cos(u) * r],
    );
    s.tri(
      [x + a / 2, y, z],
      [x + a / 2, y + Math.sin(u) * r * 1.25, z + Math.cos(u) * r],
      [x + a / 2, y + Math.sin(t) * r * 1.25, z + Math.cos(t) * r],
    );
    s.tri(
      [x - a / 2, y, z],
      [x - a / 2, y + Math.sin(t) * r * 1.25, z + Math.cos(t) * r],
      [x - a / 2, y + Math.sin(u) * r * 1.25, z + Math.cos(u) * r],
    );
  }
  s.ink(gold).row(5, [x - a * 0.4, y + r * 1.22, z], [x + a * 0.4, y + r * 1.22, z], (px, py, pz) =>
    s
      .onion(px, py, pz, w * 0.022, w * 0.05, 7)
      .cylinder(px, py + w * 0.05, pz, w * 0.008, w * 0.035, 5, 0),
  );
}

/** The tower over a shrine: a square pyramid with a ribbed dome. */
export function vimana(
  s: Solid,
  x: number,
  z: number,
  w: number,
  tiers: number,
  base: number,
  colours: readonly string[],
  gold = '#d0a640',
) {
  s.ink(STONE)
    .box(x, 0, z, w, base, w)
    .ink(LIGHT)
    .box(x, base, z, w + 0.8, 0.4, w + 0.8, true);
  let [y, a] = [base + 0.4, w * 0.92];
  for (let i = 0; i < tiers; i += 1) {
    const h = a * 0.3;
    s.ink(colours[i % colours.length]!)
      .taper(x, y, z, a, h, a, a * 0.84, a * 0.84)
      .ink(colours[(i + 1) % colours.length]!)
      .box(x, y + h, z, a * 0.9, h * 0.14, a * 0.9, true);
    for (const k of [-1, 1])
      for (const j of [-1, 1])
        s.dome(x + k * a * 0.4, y + h * 1.14, z + j * a * 0.4, a * 0.07, a * 0.09, 6, 3);
    y += h * 1.14;
    a *= 0.76;
  }
  s.ink(colours[0]!)
    .cylinder(x, y, z, a * 0.42, a * 0.22, 12)
    .onion(x, y + a * 0.22, z, a * 0.62, a * 0.72, 16)
    .ink(gold)
    .onion(x, y + a * 0.94, z, a * 0.12, a * 0.24, 8)
    .cylinder(x, y + a * 1.18, z, a * 0.03, a * 0.2, 5, 0);
}

/** A flat-roofed hall of stone pillars. */
export function hall(
  s: Solid,
  x: number,
  z: number,
  w: number,
  d: number,
  h: number,
  nx: number,
  nz: number,
) {
  s.ink('#a3957e')
    .box(x, 0, z, w, 1, d)
    .ink(LIGHT)
    .box(x, h, z, w + 1.6, 0.9, d + 1.6, true)
    .ink(STONE)
    .box(x, h + 0.9, z, w - 0.6, 0.7, d - 0.6);
  for (let i = 0; i < nx; i += 1)
    for (let j = 0; j < nz; j += 1) {
      const [px, pz] = [
        x - w / 2 + 0.9 + ((w - 1.8) * i) / (nx - 1),
        z - d / 2 + 0.9 + ((d - 1.8) * j) / (nz - 1),
      ];
      s.ink(STONE)
        .box(px, 1, pz, 0.8, h - 1.6, 0.8)
        .ink(LIGHT)
        .box(px, h - 0.6, pz, 1.35, 0.6, 1.35)
        .box(px, 1, pz, 1.1, 0.5, 1.1);
    }
}

export const walls = (s: Solid, w: number, d: number, h: number, gap: number) => {
  s.ink('#c2b59e');
  for (const k of [-1, 1])
    s.box((k * w) / 2, 0, 0, 1, h, d).box(k * (w / 4 + gap / 4), 0, d / 2, w / 2 - gap / 2, h, 1);
  s.box(0, 0, -d / 2, w, h, 1);
};

/** The Bull Temple: a gate tower, and behind it a hall around one granite bull 4.6 m high. Front is +z. */
export function bullTemple() {
  const s = new Solid();
  const c = ['#d9c59a', '#c7ad7c', '#e6d7b4', '#b98f6a'];
  walls(s, 36, 56, 2.6, 9);
  gopura(s, 0, 20, 11, 7, 4, 5.6, c);
  hall(s, 0, 9, 11, 12, 4.8, 4, 4);
  s.ink('#c9b78f')
    .box(0, 0, -6, 15, 6.6, 17)
    .ink('#e6d7b4')
    .box(0, 6.6, -6, 16.4, 0.8, 18.4, true)
    .ink('#c9b78f')
    .box(0, 7.4, -6, 12, 2, 13);
  s.ink('#3b2c20').panes('front', 2.56, 0, 0, 1, 0.4, 4.4, 5.2);
  for (const k of [-1, 1])
    s.panes(k > 0 ? 'right' : 'left', k * 7.56, -12, 0, 4, 1.4, 1.5, 3.6, true);
  vimana(s, 0, -6, 7, 2, 9.4, c);
  // the bull, looking out of the door
  s.at(0, 0.6, -1.5, 0, () => {
    s.ink('#26231f')
      .box(0, 0, 0, 3.6, 0.5, 6.4)
      .dome(0, 0.5, -0.6, 1.7, 2.6, 14)
      .dome(0, 0.5, 1.1, 1.4, 2.9, 14)
      .dome(0, 2.3, 2.3, 0.85, 1.1, 12)
      .box(0, 2.2, 2.9, 0.9, 0.7, 0.9);
    for (const k of [-1, 1])
      s.cylinder(k * 0.45, 3.2, 2.2, 0.13, 0.7, 6, 0.03).box(k * 1, 0.5, 2.3, 0.6, 0.6, 2);
    s.ink('#e7b43c').lathe(
      0,
      1.6,
      1.9,
      [
        [1.3, 0],
        [1.3, 0.35],
      ],
      12,
    );
  });
  return s.geometry();
}

/** Halasuru Someshwara: a long walled temple with a tall eastern gate. Front is +z. */
export function someshwara() {
  const s = new Solid();
  const c = ['#d5c6a6', '#bfae8c', '#e5dabf', '#a8b3a0'];
  walls(s, 50, 88, 3.4, 15);
  gopura(s, 0, 42, 18, 11, 6, 8, c);
  hall(s, 0, 18, 22, 24, 5.2, 7, 7);
  hall(s, 0, -4, 17, 16, 5.6, 5, 5);
  s.ink(STONE).box(0, 0, -20, 15, 6, 17);
  vimana(s, 0, -22, 9.5, 3, 6.6, c);
  for (const k of [-1, 1]) vimana(s, k * 17, -20, 5.4, 2, 4, c);
  s.ink('#c9a24a').cylinder(0, 0, 33, 0.28, 13, 8, 0.2).ink('#d6c7a2').box(0, 0, 33, 2.4, 1.2, 2.4);
  for (let i = 0; i < 3; i += 1) s.box(0.9, 11.4 + i * 0.6, 33, 1.8, 0.12, 0.7);
  return s.geometry();
}

/** The cave temple of Gavipuram: two great stone discs for the sun and the moon stand in the yard. Front is +z. */
export function gaviGangadhareshwara() {
  const s = new Solid();
  const c = ['#e0c9a0', '#c98d6b', '#efe2c6', '#8fa79a'];
  s.ink('#8d8475')
    .taper(0, 0, -11, 36, 8, 14, 20, 5)
    .taper(-10, 0, -9, 16, 6, 12, 9, 5)
    .taper(11, 0, -8, 15, 5.4, 10, 8, 4);
  hall(s, 0, -2, 18, 7, 4, 6, 3);
  vimana(s, 0, -7, 5.4, 2, 7.6, c);
  s.ink('#3b2c20').panes('front', -5.4, 0, 0, 1, 1, 3, 2.6);
  for (const x of [-7.5, -3.2]) {
    s.ink('#9c917e').box(x, 0, 8, 0.7, 2.6, 0.7).ink(LIGHT);
    s.at(x, 4.4, 8, 0, () => {
      const n = 22;
      for (let i = 0; i < n; i += 1) {
        const [a, b] = [(i / n) * Math.PI * 2, ((i + 1) / n) * Math.PI * 2];
        const p = (t: number, z: number): readonly [number, number, number] => [
          Math.cos(t) * 1.9,
          Math.sin(t) * 1.9,
          z,
        ];
        s.tri([0, 0, 0.25], p(a, 0.25), p(b, 0.25))
          .tri([0, 0, -0.25], p(b, -0.25), p(a, -0.25))
          .quad(p(a, 0.25), p(a, -0.25), p(b, -0.25), p(b, 0.25));
      }
    });
  }
  // the trident and the drum
  s.ink('#9c917e').cylinder(3.2, 0, 8, 0.28, 4.6, 8).ink(LIGHT).box(3.2, 4.6, 8, 2.2, 0.3, 0.4);
  for (const k of [-1, 0, 1]) s.taper(3.2 + k * 0.95, 4.9, 8, 0.36, 1.6, 0.36, 0.06, 0.06);
  s.ink('#9c917e')
    .cylinder(7.5, 0, 8, 0.28, 3.4, 8)
    .ink(LIGHT)
    .lathe(
      7.5,
      3.4,
      8,
      [
        [1, 0],
        [0.42, 0.9],
        [1, 1.8],
        [0, 1.85],
      ],
      12,
    );
  return s.geometry();
}

/** The old temple at Begur, home of the stone that first names the city: low shrines and a later, taller gate. Front is +z. */
export function begurTemple() {
  const s = new Solid();
  const c = ['#e2cf9f', '#c9a873', '#f0e4c6', '#b9785a'];
  walls(s, 58, 76, 2.8, 15);
  gopura(s, 0, 36, 17, 10, 5, 7, c);
  hall(s, 0, 9, 18, 16, 4.2, 6, 5);
  for (const [x, z, w] of [
    [0, -8, 7],
    [-15, -6, 6],
    [15, -6, 6],
    [-15, 12, 5],
    [15, 12, 5],
  ] as const)
    vimana(s, x, z, w, 2, 4.2, ['#c8bb9f', '#b3a489', '#d6cab0']);
  return s.geometry();
}

/** ISKCON's temple on Hare Krishna Hill: old tower shapes around halls of glass. Front is +z. */
export function iskcon() {
  const s = new Solid();
  const white = '#ece7da';
  const c = ['#efe9db', '#d8cfba', '#f5f0e4'];
  s.ink('#8f8a73').taper(0, -2, -4, 128, 9, 92, 104, 72);
  for (let i = 0; i < 16; i += 1)
    s.ink(i % 2 ? '#d8cfbc' : '#c8bea9').box(0, i * 0.55 - 2, 46 - i * 1.4, 20, 0.55, 3);
  s.at(0, 7, 0, 0, () => {
    s.ink(white).box(0, 0, -6, 62, 11, 44).ink('#d8cfba').box(0, 11, -6, 64, 1, 46, true);
    s.ink('#6f9fb0', 0.75);
    s.panes('front', 16.1, -25, 25, 9, 1, 4.4, 8.4).panes('back', -28.1, -25, 25, 9, 1, 4.4, 8.4);
    for (const k of ['left', 'right'] as const)
      s.panes(k, (k === 'left' ? -1 : 1) * 31.1, -22, 10, 7, 1, 3.8, 8.4);
    gopura(s, 0, 18, 15, 9, 4, 9, c);
    // glass pyramids between the towers
    s.ink('#7fb0bf', 0.85)
      .taper(0, 12, -6, 24, 9, 24, 3, 3)
      .taper(-20, 12, -6, 13, 6, 18, 2, 3)
      .taper(20, 12, -6, 13, 6, 18, 2, 3);
    for (const [x, z, w] of [
      [0, -22, 13],
      [-24, -20, 8],
      [24, -20, 8],
      [-24, 9, 8],
      [24, 9, 8],
    ] as const)
      vimana(s, x, z, w, 3, 12, c);
    s.ink('#d9ab3e').cylinder(0, 0, 27, 0.35, 17, 10, 0.25).box(0, 0, 27, 2.6, 1.4, 2.6);
  });
  return s.geometry();
}

/** Bhoga Nandeeshwara at the foot of Nandi Hills: twin shrines of the 9th century inside a long wall. Front is +z. */
export function bhogaNandeeshwara() {
  const s = new Solid();
  const c = ['#b9ab93', '#a39580', '#c9bca4'];
  walls(s, 112, 72, 4, 16);
  hall(s, 0, 36, 20, 9, 6, 6, 3);
  for (const x of [-15, 15]) {
    vimana(s, x, -12, 10, 3, 6, c);
    hall(s, x, 2, 13, 14, 4.8, 5, 5);
  }
  hall(s, 0, 2, 8, 9, 4.6, 3, 3);
  hall(s, 0, -28, 92, 6, 4, 26, 2);
  // the stepped tank
  s.ink('#9b8f7b');
  for (let i = 0; i < 4; i += 1)
    for (const k of [-1, 1])
      s.box(44, -0.2 - i * 0.02, k * (15 - i * 2), 24 - i * 4, 0.9 - i * 0.2, 2).box(
        44 + k * (12 - i * 2),
        -0.2 - i * 0.02,
        0,
        2,
        0.9 - i * 0.2,
        30 - i * 4,
      );
  s.ink('#3f6a60').quad([37, 0.15, 9], [51, 0.15, 9], [51, 0.15, -9], [37, 0.15, -9]);
  return s.geometry();
}

/** The small granite temple on top of Nandi Hills. */
export function yogaNandeeshwara() {
  const s = new Solid();
  walls(s, 44, 50, 3.4, 11);
  gopura(s, 0, 24, 10, 6.5, 3, 5.4, ['#c8bba2', '#b0a28a', '#d8ccb4']);
  hall(s, 0, 5, 14, 13, 4.4, 5, 5);
  vimana(s, 0, -8, 8, 2, 4.8, ['#bdb09a', '#a79a84', '#cec2ab']);
  return s.geometry();
}
