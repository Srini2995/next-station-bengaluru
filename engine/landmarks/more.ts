import { Solid } from '../solid';
import { gopura, hall, vimana, walls } from './temples';

type V3 = readonly [number, number, number];

/** The Dharmaraya temple: a short, bright gate tower squeezed between houses. Front is +z. */
export function dharmaraya() {
  const s = new Solid();
  const c = ['#a9d3b0', '#e7a7a8', '#f3e7b6', '#8fc4cf'];
  walls(s, 23, 56, 3, 9);
  gopura(s, 0, 25, 11, 7, 4, 5.4, c);
  for (const k of [-1, 1]) gopura(s, k * 9, 25.4, 5.2, 5, 2, 5, c);
  hall(s, 0, 8, 15, 20, 4.4, 5, 5);
  s.ink('#c9b78f').box(0, 0, -12, 14, 5, 15);
  vimana(s, 0, -13, 6.4, 2, 5.2, c);
  s.ink('#c9a24a').cylinder(0, 0, 18.6, 0.2, 8, 8, 0.14);
  return s.geometry();
}

/** Kote Venkataramana: a low stone temple of the 1680s with a tower over its gate. Front is +z. */
export function koteVenkataramana() {
  const s = new Solid();
  const c = ['#bdb49c', '#a89f88', '#cfc6ad'];
  walls(s, 39, 33, 2.8, 10);
  gopura(s, 0, 14.5, 11, 6.4, 6, 5.4, c);
  for (const k of [-1, 1]) vimana(s, k * 13, 3, 5.6, 2, 3.6, ['#e3d3ab', '#d5c295', '#efe2c2']);
  hall(s, 0, 2, 16, 12, 4.6, 6, 4);
  s.ink('#b7aa94').box(0, 0, -9, 10, 5, 10);
  vimana(s, 0, -9.5, 6.6, 2, 5.4, c);
  // The tall stone lamp pillar in front.
  s.ink('#a3957e')
    .box(0, 0, 21, 2, 1, 2)
    .cylinder(0, 1, 21, 0.4, 9, 8, 0.28)
    .ink('#cdc1ab')
    .box(0, 10, 21, 1.1, 0.4, 1.1)
    .onion(0, 10.4, 21, 0.4, 0.9, 8);
  return s.geometry();
}

/** Ranganathaswamy in Chickpet: pillars and a slim gate in a narrow lane. Front is +z. */
export function ranganathaswamy() {
  const s = new Solid();
  const c = ['#e2cda0', '#b98f6a', '#f0e4c6', '#8fa79a'];
  gopura(s, 0, 9.5, 9, 5, 4, 5, c);
  hall(s, 0, 1, 11, 11, 4.6, 4, 4);
  s.ink('#b7aa94').box(0, 0, -7.5, 10, 5, 7);
  vimana(s, 0, -7.5, 5.4, 2, 5.2, c);
  return s.geometry();
}

/** Ragigudda: a rocky mound with steps, three great carved boulders, and the temple on top. Front is +z. */
export function ragigudda() {
  const s = new Solid();
  const rock = ['#9b9184', '#8a8177', '#a89d8e'];
  for (let i = 0; i < 26; i += 1) {
    const a = (i / 26) * Math.PI * 2;
    const r = 24 + ((i * 37) % 11);
    s.ink(rock[i % 3]!).dome(
      Math.cos(a) * r,
      -2,
      Math.sin(a) * r,
      9 + ((i * 13) % 6),
      7 + ((i * 7) % 4),
      9,
      4,
    );
  }
  s.ink('#9b9184').taper(0, -2, 0, 54, 11.5, 50, 36, 34);
  s.ink('#cfc3ab');
  for (let i = 0; i < 17; i += 1) s.box(0, i * 0.55 - 0.4, 34 - i * 0.95, 7, 0.6, 1.3);
  s.at(0, 9.4, 0, 0, () => {
    s.ink('#cdc1ab').box(0, 0, 0, 34, 0.5, 32);
    const c = ['#efd9a6', '#d58a5b', '#f6ecd0', '#7fa7b5'];
    gopura(s, 0, 13, 10, 5.5, 4, 5, c);
    hall(s, 0, 2, 16, 12, 4.4, 5, 4);
    s.ink('#e9dcc0').box(0, 0, -8, 12, 5, 9);
    vimana(s, 0, -8, 7, 3, 5.4, c);
  });
  // Brahma, Vishnu and Shiva: the three rocks at the side.
  for (const [i, x] of [-7, 0, 7].entries()) {
    s.ink('#8f867a').dome(31, 0, x, 3.4, 11.5 + (i % 2), 9, 5);
    s.ink('#d9cdb6').panes('right', 34.2, -x, -x, 1, 2, 2.2, 4, true);
  }
  return s.geometry();
}

/** Ghati Subramanya: a painted gate among hills, with a long hall behind. Front is +z. */
export function ghatiSubramanya() {
  const s = new Solid();
  const c = ['#e9dfc4', '#d9cba6', '#f4ecd8', '#cfbf97'];
  walls(s, 46, 62, 3.4, 13);
  gopura(s, 0, 29, 15, 9, 5, 6.6, c);
  hall(s, 0, 9, 22, 22, 4.8, 6, 6);
  s.ink('#d9c9a4').box(0, 0, -14, 17, 6, 17).ink('#f2e6c8').box(0, 6, -14, 18, 0.7, 18, true);
  vimana(s, 0, -14, 8.6, 3, 6.6, c);
  for (const k of [-1, 1]) vimana(s, k * 15, -18, 4.6, 2, 4, c);
  s.ink('#c9a24a').cylinder(0, 0, 22, 0.24, 11, 8, 0.18);
  return s.geometry();
}

/** Dodda Ganesha: a small pillared temple, with the great figure inside its door. Front is +z. */
export function doddaGanesha() {
  const s = new Solid();
  const c = ['#e6cf9f', '#c98d6b', '#f2e6c6', '#8fa79a'];
  hall(s, 0, 8, 15, 11, 4.8, 5, 4);
  s.ink('#cdbb96').box(0, 0, -5, 15, 7, 14).ink('#eadcbc').box(0, 7, -5, 16.4, 0.7, 15.4, true);
  vimana(s, 0, -5, 7.4, 2, 7.6, c);
  s.ink('#3b2c20').panes('front', 2.06, 0, 0, 1, 0.2, 5, 5.4);
  s.at(0, 0.3, 2.9, 0, () => {
    s.ink('#2b2723').dome(0, 0, 0, 2.3, 2.6, 14).dome(0, 1.9, 0.1, 1.3, 2, 12);
    for (const k of [-1, 1])
      s.dome(k * 1.5, 2.3, -0.1, 0.8, 1.2, 9, 4).dome(k * 1.6, 0, 0.9, 0.8, 0.8, 9, 4);
    s.taper(0, 0.9, 1.1, 0.5, 1.8, 0.5, 0.7, 0.6).ink('#e7b43c').onion(0, 3.7, 0.1, 0.9, 1.2, 12);
  });
  return s.geometry();
}

/** Shivoham: Shiva sits cross-legged, 20 m high, in front of a painted mountain. Front is +z. */
export function shivoham() {
  const s = new Solid();
  const [skin, cloth, hair] = ['#e8dfc6', '#d9c79c', '#5b4a3a'];
  // The mountain.
  s.ink('#8a9aa6');
  for (const [x, z, w, h] of [
    [-14, -12, 10, 13],
    [-8, -14, 11, 18],
    [-2, -15, 12, 22],
    [5, -14, 11, 17],
    [10, -13, 10, 20],
    [15, -12, 9, 12],
  ] as const) {
    s.ink('#a3a8a9').taper(x, 0, z, w, h * 0.7, 10, w * 0.38, 4);
    s.ink('#f2f5f7').taper(x, h * 0.7, z, w * 0.38, h * 0.3, 4, 0.4, 0.4);
  }
  s.ink('#b9ae9b').box(0, 0, 2, 25, 1.6, 20).ink('#6fa9bd').box(0, 1.6, 9.6, 23, 0.12, 4.6);
  s.at(0, 1.6, 0, 0, () => {
    // Crossed legs on a tiger skin.
    s.ink('#c98a3a').cylinder(0, 0, 1, 8.4, 0.5, 22);
    s.ink(cloth);
    for (const k of [-1, 1])
      s.at(k * 4.1, 0.4, 2.6, k * -24, () => s.dome(0, 0, 0, 4.6, 2.9, 16, 6));
    s.ink(skin);
    for (const k of [-1, 1])
      s.at(k * 2.2, 0.6, 5.4, k * 62, () => s.dome(0, 0, 0, 2.6, 1.5, 12, 5));
    // Body, chest and shoulders.
    s.lathe(
      0,
      1.4,
      0,
      [
        [3.3, 0],
        [2.7, 2.4],
        [3.2, 5],
        [3.9, 7.2],
        [2.9, 8.5],
        [1.1, 9],
      ],
      20,
    );
    for (const k of [-1, 1]) s.dome(k * 3.5, 7.6, 0, 1.35, 1.5, 12, 5);
    // Arms: one hand blesses, one rests on the knee.
    const limb = (a: V3, b: V3, r0: number, r1: number) => {
      const n = 10;
      const d: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const l = Math.hypot(...d);
      const up: V3 = Math.abs(d[1] / l) > 0.9 ? [1, 0, 0] : [0, 1, 0];
      const u: V3 = [
        d[1] * up[2] - d[2] * up[1],
        d[2] * up[0] - d[0] * up[2],
        d[0] * up[1] - d[1] * up[0],
      ];
      const ul = Math.hypot(...u);
      const v: V3 = [
        (d[1] * u[2] - d[2] * u[1]) / (l * ul),
        (d[2] * u[0] - d[0] * u[2]) / (l * ul),
        (d[0] * u[1] - d[1] * u[0]) / (l * ul),
      ];
      const ringAt = (o: V3, r: number) =>
        Array.from({ length: n + 1 }, (_, i) => {
          const t = (i / n) * Math.PI * 2;
          const [p, q] = [(Math.cos(t) * r) / ul, Math.sin(t) * r];
          return [
            o[0] + u[0] * p + v[0] * q,
            o[1] + u[1] * p + v[1] * q,
            o[2] + u[2] * p + v[2] * q,
          ] as const;
        });
      s.skin([ringAt(a, r0), ringAt(b, r1)], () => {}, 80);
    };
    limb([-3.9, 8.2, 0], [-5.4, 4.6, 1.6], 1.15, 0.9);
    limb([-5.4, 4.6, 1.6], [-4.4, 7, 4.6], 0.9, 0.7);
    s.box(-4.3, 6.8, 4.8, 1.1, 1.9, 0.5);
    limb([3.9, 8.2, 0], [5.6, 4.6, 1.4], 1.15, 0.9);
    limb([5.6, 4.6, 1.4], [4.6, 3.2, 5.2], 0.9, 0.7);
    // Neck with the snake and beads, head, piled hair with the moon.
    s.cylinder(0, 10, 0, 1.05, 1.2, 12)
      .ink('#3f6b52')
      .lathe(
        0,
        10,
        0,
        [
          [1.2, 0],
          [1.55, 0.3],
          [1.2, 0.6],
        ],
        16,
      );
    s.ink('#7a3b24').lathe(
      0,
      8.9,
      0.3,
      [
        [2.3, 0],
        [2.5, 0.25],
        [2.3, 0.5],
      ],
      18,
    );
    s.ink(skin).lathe(
      0,
      11,
      0.15,
      [
        [0.9, 0],
        [1.5, 0.8],
        [1.72, 1.9],
        [1.55, 3],
        [0.8, 3.7],
        [0, 3.9],
      ],
      18,
    );
    s.ink(hair).lathe(
      0,
      12.4,
      -0.35,
      [
        [1.85, 0],
        [2, 1.2],
        [1.6, 2.4],
        [1.15, 3],
        [1.35, 4],
        [0.9, 5],
        [0, 5.5],
      ],
      16,
    );
    for (const k of [-1, 1]) s.taper(k * 1.9, 8.6, -0.5, 1.5, 5, 1.1, 0.7, 0.8);
    s.ink('#26211c');
    for (const k of [-1, 1]) s.box(k * 0.62, 13, 1.78, 0.66, 0.16, 0.14);
    s.box(0, 11.9, 1.68, 0.66, 0.12, 0.14);
    s.ink('#c2261c').box(0, 13.4, 1.76, 0.16, 0.6, 0.12);
    s.ink('#f4f6f8', 0.4).box(1, 16.2, 1.1, 0.9, 0.3, 0.3);
    // The trident and the drum.
    s.ink('#c9a24a').cylinder(7.4, 0, 2, 0.17, 15, 8);
    for (const k of [-1, 0, 1])
      s.taper(7.4 + k * 0.85, 15 - Math.abs(k) * 0.2, 2, 0.3, 2.4, 0.3, 0.05, 0.05);
    s.box(7.4, 14.7, 2, 2, 0.3, 0.3);
    s.ink('#8b4a2b').lathe(
      7.4,
      11,
      2,
      [
        [0.8, 0],
        [0.3, 0.7],
        [0.8, 1.4],
      ],
      12,
    );
  });
  return s.geometry();
}

/** Jamia Masjid: white marble, two slim towers, a row of arches on every floor, and round domes. Front is +z. */
export function jamiaMasjid() {
  const s = new Solid();
  const [marble, trim, dark] = ['#f1eee6', '#dcd6c8', '#56605f'];
  s.ink('#b9b0a0').box(0, 0, 0, 56, 1, 64);
  s.at(0, 1, 0, 0, () => {
    s.ink(marble).box(0, 0, -2, 50, 15, 52);
    for (const y of [4.8, 9.8, 15]) s.ink(trim).box(0, y, -2, 51.4, 0.5, 53.4, true);
    for (const [y, h] of [
      [0.4, 3],
      [5.6, 2.7],
      [10.6, 2.7],
    ] as const) {
      s.ink(dark, 0.6).panes('front', 24.06, -21, 21, 11, y, 2.5, h, true);
      for (const k of ['left', 'right'] as const)
        s.panes(k, k === 'left' ? -25.06 : 25.06, -25, 21, 11, y, 2.3, h, true);
      s.panes('back', -28.06, -21, 21, 11, y, 2.3, h, true);
    }
    // The gate: a tall arch between the towers.
    s.ink(marble).box(0, 0, 25, 13, 19, 4).ink(trim).box(0, 19, 25, 14, 0.7, 5, true);
    s.ink(dark, 0.7).panes('front', 27.06, 0, 0, 1, 0, 6.4, 8.4, true);
    s.ink(trim).panes('front', 27.03, 0, 0, 1, 0, 7.6, 8.6, true);
    for (const k of [-1, 1]) {
      // Towers with balconies.
      s.at(k * 9.6, 0, 25, 0, () => {
        s.ink(marble).cylinder(0, 0, 0, 2.1, 20, 16, 1.9);
        for (const y of [7, 14, 20])
          s.ink(trim).lathe(
            0,
            y,
            0,
            [
              [1.9, 0],
              [2.8, 0.6],
              [2.8, 1.3],
              [0, 1.3],
            ],
            16,
            false,
          );
        s.ink(marble)
          .cylinder(0, 21.3, 0, 1.6, 7, 14, 1.5)
          .ink(trim)
          .lathe(
            0,
            28.3,
            0,
            [
              [1.5, 0],
              [2.3, 0.5],
              [2.3, 1],
              [0, 1],
            ],
            14,
            false,
          );
        for (let i = 0; i < 6; i += 1)
          s.ink(marble).cylinder(
            Math.cos(i * 1.047) * 1.3,
            29.3,
            Math.sin(i * 1.047) * 1.3,
            0.16,
            2.3,
            6,
          );
        s.ink(marble)
          .onion(0, 31.6, 0, 1.7, 3, 14)
          .ink('#c9a24a')
          .cylinder(0, 34.5, 0, 0.1, 1.6, 6, 0.02);
      });
    }
    // Domes: one large, four small.
    s.ink(marble).cylinder(0, 15.5, -8, 7.4, 2.4, 24).ink(trim).cylinder(0, 17.9, -8, 7.8, 0.5, 24);
    s.ink(marble)
      .onion(0, 18.4, -8, 7.2, 10, 28)
      .ink('#c9a24a')
      .cylinder(0, 28.2, -8, 0.24, 3, 8, 0.03);
    for (const a of [-1, 1])
      for (const b of [-1, 1]) {
        s.ink(marble)
          .cylinder(a * 18, 15.5, -2 + b * 19, 2.9, 1.4, 16)
          .onion(a * 18, 16.9, -2 + b * 19, 2.9, 4.2, 16);
        s.ink('#c9a24a').cylinder(a * 18, 21, -2 + b * 19, 0.12, 1.5, 6, 0.02);
      }
  });
  return s.geometry();
}

/** Maha Bodhi Society: a straight-sided brick tower after Bodh Gaya, and a stone stupa at the gate. Front is +z. */
export function mahaBodhi() {
  const s = new Solid();
  const [brick, pale] = ['#b87d55', '#ddc49c'];
  s.ink('#a79f8f').box(0, 0, 0, 23, 1, 23);
  s.ink(brick).box(0, 1, 0, 19, 7, 19).ink(pale).box(0, 8, 0, 20, 0.7, 20, true);
  s.ink('#3b2c20', 0.5);
  for (const i of [0, 90, 180, 270])
    s.at(0, 1, 0, i, () => s.panes('front', 9.56, -6, 6, 4, 0.8, 2, 3.2, true));
  const tower = (x: number, z: number, w: number, y: number, h: number) => {
    const n = 7;
    for (let i = 0; i < n; i += 1) {
      const [a, b] = [w * (1 - (0.62 * i) / n), w * (1 - (0.62 * (i + 1)) / n)];
      s.ink(brick)
        .taper(x, y + (h * i) / n, z, a, h / n, a, b, b)
        .ink(pale)
        .box(x, y + (h * (i + 1)) / n - 0.2, z, b * 1.08, h * 0.022, b * 1.08, true);
      s.ink('#5a3a26');
      for (const t of [0, 90, 180, 270])
        s.at(x, 0, z, t, () =>
          s.panes(
            'front',
            (a + b) / 4 + a * 0.02,
            -a * 0.26,
            a * 0.26,
            3,
            y + (h * i) / n + h * 0.03,
            a * 0.11,
            h * 0.05,
            true,
          ),
        );
    }
    s.ink(pale)
      .cylinder(x, y + h, z, w * 0.17, h * 0.04, 14)
      .onion(x, y + h * 1.04, z, w * 0.18, h * 0.1, 14)
      .ink('#c9a24a')
      .cylinder(x, y + h * 1.13, z, w * 0.03, h * 0.12, 8, 0.02);
  };
  tower(0, -1, 9.6, 8.7, 24);
  for (const a of [-1, 1]) for (const b of [-1, 1]) tower(a * 7.4, b * 7.4, 3.2, 8.7, 6.4);
  s.at(0, 0, 21, 0, () => {
    s.ink('#c9c2b4')
      .cylinder(0, 0, 0, 4.6, 1.2, 24)
      .cylinder(0, 1.2, 0, 3.8, 0.8, 24)
      .dome(0, 2, 0, 3.4, 3.8, 24, 8)
      .box(0, 5.6, 0, 1.5, 0.9, 1.5);
    s.ink('#c9a24a');
    for (let i = 0; i < 6; i += 1) s.cylinder(0, 6.5 + i * 0.38, 0, 0.9 - i * 0.13, 0.16, 12);
    s.cylinder(0, 6.5, 0, 0.1, 3.2, 6, 0.03);
  });
  return s.geometry();
}

/** Chowdiah Memorial Hall: a concert hall that is a violin lying on its back. The neck points to the front, +z. */
export function chowdiahHall() {
  const s = new Solid();
  s.at(0, 0, 0, 0, () => violin(s), 1.16);
  return s.geometry();
}

function violin(s: Solid) {
  const [wood, edge, ebony] = ['#a8552a', '#5d2c16', '#1f1a18'];
  // Half the outline of the body, from the tail (-z) to the neck (+z), 46 m long.
  const half: readonly (readonly [number, number])[] = [
    [0, -24],
    [6, -23.6],
    [11.5, -21.5],
    [15.4, -17.5],
    [16.6, -12.5],
    [15.6, -7.5],
    [13, -4],
    [12.4, -2.6],
    [10.2, -1],
    [9.5, 2],
    [10, 5],
    [11.6, 6.4],
    [11.2, 7.6],
    [13, 10.4],
    [13.5, 14],
    [12.2, 18],
    [8.8, 20.8],
    [4.4, 22],
    [0, 22.2],
  ];
  const outline = [
    ...half,
    ...half
      .slice(1, -1)
      .toReversed()
      .map(([x, z]) => [-x, z] as const),
  ];
  const n = outline.length;
  const top = (x: number, z: number) =>
    8.6 + 2.2 * Math.max(0, 1 - (x / 15) ** 2) * Math.max(0, 1 - ((z + 1) / 25) ** 2);
  for (let i = 0; i < n; i += 1) {
    const [a, b] = [outline[i]!, outline[(i + 1) % n]!];
    s.ink('#8e4623').quad(
      [a[0] * 0.985, 0, a[1] * 0.985],
      [a[0] * 0.985, 7.9, a[1] * 0.985],
      [b[0] * 0.985, 7.9, b[1] * 0.985],
      [b[0] * 0.985, 0, b[1] * 0.985],
    );
    // The edge stands out a little, as on a real one.
    s.ink(edge).quad(
      [a[0] * 1.03, 7.7, a[1] * 1.03],
      [a[0] * 1.03, 8.6, a[1] * 1.03],
      [b[0] * 1.03, 8.6, b[1] * 1.03],
      [b[0] * 1.03, 7.7, b[1] * 1.03],
    );
  }
  // The belly: strips from side to side.
  const wide = (z: number) => {
    for (let i = 0; i + 1 < half.length; i += 1) {
      const [p, q] = [half[i]!, half[i + 1]!];
      if (z >= p[1] && z <= q[1]) return p[0] + ((q[0] - p[0]) * (z - p[1])) / (q[1] - p[1] || 1);
    }
    return 0;
  };
  const [rows, cols] = [30, 12];
  const grid = Array.from({ length: rows + 1 }, (_, i) => {
    const z = -24 + (46.2 * i) / rows;
    const w = wide(z) * 1.03;
    return Array.from({ length: cols + 1 }, (__, k) => {
      const x = w * (1 - (2 * k) / cols);
      return [x, top(x, z) + (Math.abs(2 * k - cols) === cols ? -0.05 : 0), z] as const;
    });
  });
  for (let i = 0; i < rows; i += 1)
    for (let k = 0; k < cols; k += 1) {
      const [a, b, c, d] = [grid[i]![k]!, grid[i]![k + 1]!, grid[i + 1]![k + 1]!, grid[i + 1]![k]!];
      const up = (q: V3): V3 => {
        const e = 0.4;
        const [gx, gz] = [
          (top(q[0] + e, q[2]) - top(q[0] - e, q[2])) / (2 * e),
          (top(q[0], q[2] + e) - top(q[0], q[2] - e)) / (2 * e),
        ];
        return [-gx, 1, -gz];
      };
      s.ink(wood)
        .tri(a, b, c, [up(a), up(b), up(c)])
        .tri(a, c, d, [up(a), up(c), up(d)]);
    }
  // Sound holes, shaped like an f.
  s.ink(ebony);
  for (const k of [-1, 1])
    for (let i = 0; i < 9; i += 1) {
      const z = -6 + i * 1.15;
      const x = k * (6.2 - Math.sin((i / 8 - 0.5) * 3) * 1.1);
      s.box(x, top(x, z) - 0.1, z, i === 0 || i === 8 ? 1.3 : 0.6, 0.22, 1.2);
    }
  // Tailpiece, bridge, fingerboard, neck and scroll.
  s.taper(0, 10.5, -15.5, 4.2, 0.9, 9, 3.4, 8.4);
  s.ink('#d9b98a').box(0, 10.6, -2, 8, 3, 0.5).ink(ebony).taper(0, 10.6, 14, 3.2, 1.1, 22, 2.6, 22);
  s.ink(wood).taper(0, 8.4, 29, 3, 2.1, 12, 2.6, 12).box(0, 7.6, 36.5, 2.8, 2.6, 4.4);
  s.lathe(
    0,
    8.2,
    39.6,
    [
      [0, -1.5],
      [1.9, -1.2],
      [1.9, 1.2],
      [0, 1.5],
    ],
    14,
  );
  s.ink(ebony);
  for (const k of [-1, 1]) for (const z of [34.8, 36.4, 38]) s.box(k * 2.5, 9, z, 2.4, 0.4, 0.4);
  s.ink('#8e4623').box(0, 0, 33, 2, 8.4, 2);
  // Seven strings, like those of Chowdiah's own violin.
  s.ink('#e9e3d2');
  for (let i = 0; i < 7; i += 1) {
    const x = (i - 3) * 0.42;
    const w = 0.07;
    s.quad([x + w, 11.6, -12], [x - w, 11.6, -12], [x - w, 13.7, -2], [x + w, 13.7, -2]);
    s.quad([x + w, 13.7, -2], [x - w, 13.7, -2], [x * 0.7 - w, 10.9, 35], [x * 0.7 + w, 10.9, 35]);
  }
  // The bow, along the side.
  s.ink('#6b3a1e')
    .box(20, 1.4, -2, 0.5, 0.6, 46)
    .ink('#f2eee2')
    .box(20, 0.7, -2, 0.4, 0.2, 44)
    .ink(ebony)
    .box(20, 0.6, -23, 1, 1.5, 2.6)
    .box(20, 0.6, 20.6, 0.8, 1.6, 1);
  // Doors in the side, and the foyer under the neck.
  s.ink('#f3c77a', 0.8)
    .panes('front', 21.9, -2.6, 2.6, 3, 0.2, 1.5, 3)
    .panes('left', -16.4, 9, 15, 3, 0.4, 1.4, 2.8)
    .panes('right', 16.4, -15, -9, 3, 0.4, 1.4, 2.8);
}

/** Ravindra Kalakshetra: a plain hall of the 1960s with a deep porch on tall fins. Front is +z. */
export function kalakshetra() {
  const s = new Solid();
  const [wall, trim] = ['#cfcfc8', '#9c2f2c'];
  s.ink(wall)
    .box(0, 0, -6, 46, 11, 42)
    .box(0, 11, -16, 30, 7, 18)
    .ink(trim)
    .box(0, 11, -6, 47, 0.7, 43, true)
    .box(0, 18, -16, 31, 0.7, 19, true);
  s.ink('#b9ae9b').box(0, 0, 21, 42, 1, 12);
  s.ink('#f1e8d2')
    .row(11, [-19, 1, 25], [19, 1, 25], (x, y, z) => s.box(x, y, z, 0.7, 9, 1.8))
    .ink(trim)
    .box(0, 10, 21, 43, 1, 12, true);
  s.ink('#3c4a50', 0.8).panes('front', 15.06, -18, 18, 10, 1, 2.9, 7.6);
  for (const k of ['left', 'right'] as const)
    s.panes(k, k === 'left' ? -23.06 : 23.06, -22, 10, 8, 2, 1.6, 6);
  return s.geometry();
}

/** The Vishalakshi Mantap: five rings of lotus petals around a round hall. */
export function lotusHall() {
  const s = new Solid();
  s.at(0, 0, 0, 0, () => lotus(s), [1, 1.35, 1]);
  return s.geometry();
}

function lotus(s: Solid) {
  const [white, rose] = ['#f6f1ec', '#e3b7b9'];
  s.ink('#c9bfae').cylinder(0, 0, 0, 42, 1.4, 32).cylinder(0, 1.4, 0, 38, 1.2, 32);
  const petal = (
    r: number,
    y: number,
    h: number,
    w: number,
    lean: number,
    count: number,
    shift: number,
  ) => {
    for (let i = 0; i < count; i += 1) {
      const a = ((i + shift) / count) * 360;
      s.at(0, y, 0, a, () => {
        const at = (t: number): V3[] => {
          const k = Math.sin(Math.min(1, t * 1.02) * Math.PI * 0.5 + 0.35) * (1 - t ** 3);
          const [z, e] = [r + Math.sin(t * 1.5) * lean, (w / 2) * Math.max(0.02, k)];
          return [
            [e, h * t, z - e * 0.35],
            [e * 0.5, h * t, z],
            [0, h * t, z + e * 0.1],
            [-e * 0.5, h * t, z],
            [-e, h * t, z - e * 0.35],
          ];
        };
        const steps = [0, 0.25, 0.5, 0.75, 0.92, 1].map(at);
        for (let j = 0; j + 1 < steps.length; j += 1)
          for (let k = 0; k < 4; k += 1) {
            const [p, q, u, v] = [
              steps[j]![k]!,
              steps[j]![k + 1]!,
              steps[j + 1]![k + 1]!,
              steps[j + 1]![k]!,
            ];
            s.ink(j > 2 ? rose : white)
              .quad(p, v, u, q)
              .ink('#e9dfd6')
              .quad(q, u, v, p);
          }
      });
    }
  };
  s.ink('#4f6f80', 0.8).cylinder(0, 2.6, 0, 30, 7, 32);
  petal(31, 2.6, 9, 13, 6, 16, 0);
  s.ink(white).cylinder(0, 9.6, 0, 27, 3.4, 32);
  petal(25, 9.4, 8.5, 11, 5, 16, 0.5);
  s.ink('#4f6f80', 0.8).cylinder(0, 13, 0, 20, 5, 28);
  petal(19, 15, 8, 8.6, 4, 14, 0);
  s.ink(white).cylinder(0, 18, 0, 15, 4, 24);
  petal(13.6, 20, 7, 6.4, 3, 12, 0.5);
  petal(8, 24.6, 6, 4.4, 2, 10, 0);
  s.ink(white)
    .cylinder(0, 22, 0, 9, 4, 20)
    .dome(0, 26, 0, 7.6, 5, 20, 6)
    .ink('#c9a24a')
    .onion(0, 30.6, 0, 1.7, 4, 14)
    .cylinder(0, 34.4, 0, 0.18, 3, 8, 0.03);
}

/** Devanahalli Fort: the real line of its walls, with a round bastion at every corner and a gate at each end. */
export function devanahalliFort() {
  const s = new Solid();
  const stone = ['#b29c7c', '#a8927a', '#bda786'];
  // Metres from the middle, clockwise from the western gate. From the map.
  const bastions: readonly (readonly [number, number])[] = [
    [-160, -45],
    [-153, -87],
    [-64, -123],
    [26, -112],
    [104, -87],
    [175, -73],
    [184, 67],
    [129, 116],
    [55, 119],
    [-30, 119],
    [-100, 107],
    [-182, 35],
    [-164, -10],
  ];
  const wall = (ax: number, az: number, bx: number, bz: number) => {
    const l = Math.hypot(bx - ax, bz - az);
    s.at((ax + bx) / 2, 0, (az + bz) / 2, (-Math.atan2(bz - az, bx - ax) * 180) / Math.PI, () => {
      s.ink(stone[0]!).box(0, -6, 0, l, 12.6, 4.6).ink(stone[2]!);
      const n = Math.round(l / 3.4);
      s.row(n, [-l / 2 + 1, 6.6, -1.8], [l / 2 - 1, 6.6, -1.8], (x, y, z) =>
        s.box(x, y, z, 2, 1.7, 0.9),
      );
      s.row(n, [-l / 2 + 1, 6.6, 1.8], [l / 2 - 1, 6.6, 1.8], (x, y, z) =>
        s.box(x, y, z, 2, 1.7, 0.9),
      );
    });
  };
  const corner = (x: number, z: number) => {
    s.ink(stone[1]!).lathe(
      x,
      -6,
      z,
      [
        [7.6, 0],
        [6.6, 13.4],
        [6.9, 13.8],
        [0, 13.8],
      ],
      16,
      false,
    );
    s.ink(stone[2]!);
    for (let i = 0; i < 12; i += 1)
      s.box(x + Math.cos(i * 0.5236) * 6, 7.8, z + Math.sin(i * 0.5236) * 6, 1.5, 1.7, 1.5);
  };
  for (const [x, z] of bastions) corner(x, z);
  for (let i = 0; i + 1 < bastions.length; i += 1)
    if (i !== 5) wall(...bastions[i]!, ...bastions[i + 1]!);
  // The gates: low arches between two walls.
  const gate = (x: number, z: number, turn: number) =>
    s.at(x, 0, z, turn, () => {
      s.ink(stone[2]!)
        .box(-5.2, -6, 0, 6, 15, 7)
        .box(5.2, -6, 0, 6, 15, 7)
        .box(0, 4.6, 0, 5, 4.4, 7, true)
        .ink('#3b2c20')
        .panes('front', -2.6, 0, 0, 1, 0, 4.3, 3.4, true)
        .panes('back', 2.6, 0, 0, 1, 0, 4.3, 3.4, true);
      s.ink('#e9dcc0').box(0, 9, 0, 16, 0.5, 7.6, true);
    });
  // The village inside. People live here, but nobody has put their houses on the map yet, so these are an example.
  const inside = (x: number, z: number) => {
    let hit = false;
    for (let i = 0, j = bastions.length - 1; i < bastions.length; j = i, i += 1) {
      const [[ax, az], [bx, bz]] = [bastions[i]!, bastions[j]!];
      if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) hit = !hit;
    }
    return hit;
  };
  const paints = ['#e6d3b0', '#d9c6a6', '#c9d3cf', '#e0b99a', '#dcd8cc', '#b9c9c2'];
  for (let i = -11; i <= 11; i += 1)
    for (let j = -7; j <= 7; j += 1) {
      const pick = (n: number) => {
        const v = Math.sin(i * 127.1 + j * 311.7 + n * 74.7) * 43758.5453;
        return v - Math.floor(v);
      };
      const [x, z] = [i * 15 + pick(1) * 3, j * 14.5 + (i % 3) * 1.5 + pick(2) * 3];
      // Keep the street between the gates, a square, and the space along the wall free.
      const street = Math.abs(z + 14 - ((x + 160) / 342) * 14) < 9;
      const edge = [-1, 1].some((a) => [-1, 1].some((b) => !inside(x + a * 20, z + b * 20)));
      if (street || edge || i % 4 === 2 || pick(3) < 0.2 || Math.hypot(x - 20, z - 34) < 24)
        continue;
      const [w, d, h] = [8 + pick(4) * 4, 8 + pick(5) * 3.5, pick(6) < 0.35 ? 6.4 : 3.5];
      s.ink(paints[Math.floor(pick(7) * paints.length)]!).box(x, -4, z, w, h + 4, d);
      if (pick(8) < 0.45)
        s.ink('#a5573b')
          .quad(
            [x - w / 2 - 0.5, h, z + d / 2 + 0.6],
            [x + w / 2 + 0.5, h, z + d / 2 + 0.6],
            [x + w / 2 + 0.5, h + 2, z],
            [x - w / 2 - 0.5, h + 2, z],
          )
          .quad(
            [x + w / 2 + 0.5, h, z - d / 2 - 0.6],
            [x - w / 2 - 0.5, h, z - d / 2 - 0.6],
            [x - w / 2 - 0.5, h + 2, z],
            [x + w / 2 + 0.5, h + 2, z],
          );
      else s.ink('#b8ada0').box(x, h, z, w + 0.5, 0.5, d + 0.5, true);
      s.ink('#4a3a30', 0.4)
        .panes('front', z + d / 2 + 0.05, x - w / 2 + 1, x + w / 2 - 1, 2, 0.6, 1.1, 1.9)
        .panes('back', z - d / 2 - 0.05, x - w / 2 + 1, x + w / 2 - 1, 2, 0.6, 1.1, 1.9);
    }
  wall(175, -73, 182, -12);
  wall(184, 67, 182, 12);
  gate(182, 0, 90);
  wall(-164, -10, -160, -20);
  gate(-160, -28, 90);
  return s.geometry();
}

/** Mayo Hall: two floors of arches in deep red, with cream trim, under Greek gables. Front is +z. */
export function mayoHall() {
  const s = new Solid();
  const [wall, trim, glass] = ['#a8462f', '#ead9b8', '#3b2a26'];
  const block = (x: number, z: number, w: number, d: number, h: number) =>
    s
      .ink(wall)
      .box(x, 0, z, w, h, d)
      .ink(trim)
      .box(x, h * 0.5, z, w + 0.7, 0.45, d + 0.7, true)
      .box(x, h, z, w + 1.2, 0.7, d + 1.2, true);
  block(0, 0, 62, 18, 11);
  block(0, 0, 20, 30, 12.4);
  for (const k of [-1, 1]) block(k * 25, 0, 14, 27, 11.6);
  for (const [z, face] of [
    [9.06, 'front'],
    [-9.06, 'back'],
  ] as const) {
    s.ink(glass, 0.6);
    for (const k of [-1, 1])
      s.panes(face, z, k * 12, k * 17, 2, 0.8, 1.9, 3, true).panes(
        face,
        z,
        k * 12,
        k * 17,
        2,
        6.4,
        1.9,
        2.8,
        true,
      );
  }
  for (const [x, w, z] of [
    [0, 20, 15],
    [-25, 14, 13.5],
    [25, 14, 13.5],
  ] as const)
    for (const k of [1, -1]) {
      const n = x === 0 ? 5 : 3;
      s.ink(glass, 0.6).panes(
        k > 0 ? 'front' : 'back',
        k * (z + 0.06),
        x - w / 2 + 2.4,
        x + w / 2 - 2.4,
        n,
        0.8,
        1.8,
        3,
        true,
      );
      s.panes(
        k > 0 ? 'front' : 'back',
        k * (z + 0.06),
        x - w / 2 + 2.4,
        x + w / 2 - 2.4,
        n,
        6.6,
        1.8,
        2.8,
        true,
      );
      s.ink(trim).row(
        n + 1,
        [x - w / 2 + 0.7, 0, k * (z + 0.5)],
        [x + w / 2 - 0.7, 0, k * (z + 0.5)],
        (px, y, pz) => s.cylinder(px, y, pz, 0.42, x === 0 ? 12.2 : 11.4, 10, 0.36),
      );
      // Gable.
      const y = x === 0 ? 13.1 : 12.3;
      s.at(x, y, k * (z - 2.6), 90, () => s.ink(trim).gable(0, 0, 0, 6.4, 3, w + 1.4));
    }
  return s.geometry();
}

/** Lok Bhavan: a wide white bungalow with a pillared porch and lower wings around a court. Front is +z. */
export function lokBhavan() {
  const s = new Solid();
  const [wall, trim, glass] = ['#f4f0e4', '#ffffff', '#4a565c'];
  const block = (x: number, z: number, w: number, d: number, h: number) =>
    s
      .ink(wall)
      .box(x, 0, z, w, h, d)
      .ink(trim)
      .box(x, h, z, w + 1, 0.6, d + 1, true)
      .ink('#d9d2c0')
      .box(x, h + 0.6, z, w - 1, 0.7, d - 1);
  block(0, 4, 46, 20, 9.4);
  block(-36, 0, 26, 15, 5.4);
  block(36, 0, 26, 15, 5.4);
  block(-20, -22, 14, 32, 5.2);
  block(20, -22, 14, 32, 5.2);
  for (const k of [-1, 1])
    s.ink(glass, 0.7)
      .panes('front', 14.06, k * 11, k * 20, 4, 0.7, 1.6, 2.8, true)
      .panes('front', 14.06, k * 11, k * 20, 4, 5.6, 1.5, 2.2, true)
      .panes('front', 7.56, k * 27, k * 46, 7, 0.8, 1.5, 2.7, true);
  // Porch for carriages.
  s.ink(trim)
    .row(6, [-7.5, 0, 22], [7.5, 0, 22], (x, y, z) => s.cylinder(x, y, z, 0.5, 8.4, 12, 0.42))
    .row(6, [-7.5, 0, 15], [7.5, 0, 15], (x, y, z) => s.cylinder(x, y, z, 0.5, 8.4, 12, 0.42));
  s.box(0, 8.4, 18, 17.4, 1, 9.6, true);
  s.at(0, 9.4, 18, 90, () => s.gable(0, 0, 0, 9.6, 2.8, 17.8));
  s.ink('#8f8a80')
    .cylinder(0, 10.7, 4, 0.12, 8, 6)
    .ink('#f08a2e')
    .box(1.2, 17.9, 4, 2.4, 0.5, 0.06, true)
    .ink('#f5f5f0')
    .box(1.2, 17.4, 4, 2.4, 0.5, 0.06, true)
    .ink('#2f8a4a')
    .box(1.2, 16.9, 4, 2.4, 0.5, 0.06, true);
  return s.geometry();
}

/** The Visvesvaraya Terminal: a curved roof over a hall of glass, and seven long platforms behind. Front is +z. */
export function terminal() {
  const s = new Solid();
  const n = 22;
  const [w, d] = [113, 34];
  // A roof that swells in the middle, like an airport.
  const y = (u: number, v: number) =>
    14 + 2.6 * Math.cos(u * Math.PI * 3) + 3 * (1 - u) + 2.2 * Math.cos((v - 0.35) * 3);
  for (let i = 0; i < n; i += 1)
    for (let k = 0; k < 6; k += 1) {
      const p = (a: number, b: number): V3 => [
        -w / 2 - 3 + (w + 6) * a,
        y(a, b),
        d / 2 + 4 - (d + 8) * b,
      ];
      const [a, b, c, e] = [
        p(i / n, k / 6),
        p((i + 1) / n, k / 6),
        p((i + 1) / n, (k + 1) / 6),
        p(i / n, (k + 1) / 6),
      ];
      s.ink(i % 4 === 0 ? '#cfd6d8' : '#eef1f1')
        .quad(a, b, c, e)
        .ink('#c9cfd0')
        .quad(e, c, b, a);
    }
  for (let i = 0; i < n; i += 1) {
    const [x0, x1] = [-w / 2 + (w * i) / n, -w / 2 + (w * (i + 1)) / n];
    const [h0, h1] = [y(i / n, 0.1) - 0.3, y((i + 1) / n, 0.1) - 0.3];
    s.ink('#5b8796', 0.85).quad([x0, 0, d / 2], [x1, 0, d / 2], [x1, h1, d / 2], [x0, h0, d / 2]);
    s.ink('#e9ecec').box(x0, 0, d / 2 + 0.3, 0.5, h0, 0.6);
  }
  s.ink('#d9dcda')
    .box(-w / 2, 0, 0, 1, 13, d)
    .box(w / 2, 0, 0, 1, 13, d)
    .box(0, 0, -d / 2, w, 12, 1);
  s.ink('#e9ecec').row(10, [-50, 0, d / 2 + 8], [50, 0, d / 2 + 8], (x, a, z) =>
    s.cylinder(x, a, z, 0.45, 9.5, 10),
  );
  s.ink('#dfe4e4').box(0, 9.5, d / 2 + 5.5, 108, 0.7, 11, true);
  // Platforms under long roofs.
  for (const z of [-24, -40, -60, -80]) {
    s.ink('#a9a49a').box(0, 0, z, 600, 1, 12);
    s.ink('#dfe4e4').row(40, [-290, 1, z], [290, 1, z], (x, a, b) => s.box(x, a, b, 0.5, 4.6, 0.5));
    s.ink('#8fa3ab').box(0, 5.6, z, 600, 0.35, 11, true);
  }
  return s.geometry();
}

/** National Military Memorial: the tall flagpole, and next to it the veeragallu, the hero stone. The rest is under the ground. */
export function militaryMemorial() {
  const s = new Solid();
  s.ink('#b9b2a4').cylinder(0, -1, 0, 11, 1.5, 28).ink('#a29b8e').cylinder(0, 0.5, 0, 4, 1, 20);
  s.ink('#dfe2e0')
    .cylinder(0, 1.5, 0, 0.55, 63, 12, 0.22)
    .ink('#c9a24a')
    .dome(0, 64.5, 0, 0.5, 0.5);
  // The flag, moving a little in the wind from the west.
  const bands = ['#138808', '#f7f6f2', '#ff9933'];
  const wave = (i: number) => Math.sin(i * 1.15) * 0.16 * i;
  for (const [k, colour] of bands.entries())
    for (let i = 0; i < 6; i += 1) {
      const [x0, x1, y0, y1] = [
        0.3 + i * 2.2,
        0.3 + (i + 1) * 2.2,
        54.6 + k * 2.95,
        57.55 + k * 2.95,
      ];
      const [z0, z1] = [wave(i), wave(i + 1)];
      s.ink(colour)
        .quad([x0, y0, z0], [x1, y0, z1], [x1, y1, z1], [x0, y1, z0])
        .quad([x1, y0, z1], [x0, y0, z0], [x0, y1, z0], [x1, y1, z1]);
    }
  // The wheel in the middle of it.
  s.ink('#1a2f6b');
  for (const face of [1, -1])
    for (let i = 0; i < 20; i += 1) {
      const at = (a: number, r: number): V3 => [
        6.9 + Math.cos(a) * r * face,
        59.02 + Math.sin(a) * r,
        wave(3) + face * 0.12,
      ];
      const [a, b] = [(i / 20) * Math.PI * 2, ((i + 1) / 20) * Math.PI * 2];
      s.quad(at(a, 1.02), at(a, 1.26), at(b, 1.26), at(b, 1.02));
      s.quad(at(a + 0.1, 0), at(a + 0.1, 1.05), at(a + 0.17, 1.05), at(a + 0.17, 0));
    }
  // The hero stone: a slab with three carved panels, cut to a round top.
  s.at(-1.5, 0, -16.8, 0, () => {
    s.ink('#8f8a80').box(0, -1, 0, 9, 2, 6).box(0, 1, 0, 7, 0.9, 4.4);
    s.ink('#77736b').box(0, 1.9, 0, 4.6, 12, 1.5);
    s.ink('#837e75').box(0, 13.9, 0, 3.8, 1.1, 1.4).box(0, 15, 0, 2.4, 0.8, 1.3, true);
    for (const z of [0.78, -0.78])
      for (let i = 0; i < 3; i += 1)
        s.ink('#97928a')
          .box(0, 3 + i * 3.6, z, 3.7, 2.9, 0.12, true)
          .ink('#6d6961')
          .box(-0.9, 3.3 + i * 3.6, z * 1.06, 0.6, 1.9, 0.16, true)
          .box(0.2, 3.3 + i * 3.6, z * 1.06, 0.7, 2.2, 0.16, true)
          .box(1.2, 3.3 + i * 3.6, z * 1.06, 0.5, 1.6, 0.16, true);
  });
  return s.geometry();
}

/** A transport plane with its wing on top and two propellers, 24 m long, nose to -z. */
function transport(s: Solid) {
  const body: readonly V3[] = [
    // along, radius, height of the middle
    [-12, 0.2, 2.5],
    [-11.2, 0.9, 2.6],
    [-9.4, 1.45, 2.9],
    [-7, 1.6, 3],
    [3, 1.6, 3],
    [8, 1.05, 3.5],
    [12, 0.3, 4.1],
  ];
  s.ink('#8d969b');
  for (let i = 0; i + 1 < body.length; i += 1)
    for (let k = 0; k < 12; k += 1) {
      const [a, b] = [(k / 12) * Math.PI * 2, ((k + 1) / 12) * Math.PI * 2];
      const [[z0, r0, y0], [z1, r1, y1]] = [body[i]!, body[i + 1]!];
      s.quad(
        [Math.cos(a) * r0, y0 + Math.sin(a) * r0, z0],
        [Math.cos(b) * r0, y0 + Math.sin(b) * r0, z0],
        [Math.cos(b) * r1, y1 + Math.sin(b) * r1, z1],
        [Math.cos(a) * r1, y1 + Math.sin(a) * r1, z1],
      );
    }
  s.ink('#39444a', 0.8).box(0, 3.5, -10.1, 1.7, 0.6, 0.9);
  s.ink('#7f888d').box(0, 4.55, -2, 29, 0.3, 2.8).box(0, 4.4, 10.6, 10, 0.2, 1.7);
  s.ink('#858e93').taper(0, 4.2, 10.4, 0.3, 4.6, 3, 0.25, 1.7);
  for (const k of [-1, 1]) {
    s.ink('#6f787d').box(k * 4.4, 4.5, -2.6, 1.3, 1.5, 6);
    s.ink('#30363a')
      .box(k * 4.4, 5.15, -5.75, 3.6, 0.16, 0.1)
      .box(k * 4.4, 3.4, -5.75, 0.16, 3.6, 0.1);
    s.ink('#2c3033').box(k * 1.9, 0, 0, 0.5, 1.5, 1.4);
  }
  s.ink('#2c3033').box(0, 0, -8.6, 0.4, 1.3, 0.8);
}

/** Yelahanka Air Base: the two big hangars and the long apron, with a row of transport planes. Front is +z. */
export function airBase() {
  const s = new Solid();
  s.ink('#a29d92').box(0, -1.4, 0, 728, 1.6, 74);
  for (const x of [36, 107]) {
    s.ink('#c3c8c4').box(x, 0, -71, 51, 12, 65);
    for (let i = 0; i < 10; i += 1) {
      const [a, b] = [(i / 10) * Math.PI, ((i + 1) / 10) * Math.PI];
      const [x0, x1] = [x - Math.cos(a) * 26.5, x - Math.cos(b) * 26.5];
      const [y0, y1] = [12 + Math.sin(a) * 7, 12 + Math.sin(b) * 7];
      s.ink('#9fb0b2')
        .quad([x0, y0, -38], [x1, y1, -38], [x1, y1, -104], [x0, y0, -104])
        .ink('#b6bdb9')
        .quad([x0, 12, -38.2], [x1, 12, -38.2], [x1, y1, -38.2], [x0, y0, -38.2])
        .quad([x1, 12, -103.8], [x0, 12, -103.8], [x0, y0, -103.8], [x1, y1, -103.8]);
    }
    s.ink('#4a555a', 0.5).panes('front', -38, x - 24, x + 24, 6, 0, 7.4, 10.6, true);
  }
  for (let i = 0; i < 9; i += 1) s.at(-190 + i * 40, 0.2, 4, 180, () => transport(s));
  return s.geometry();
}
