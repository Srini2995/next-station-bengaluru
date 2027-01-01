import { Solid } from '../solid';

/** Notches along the top of a wall. */
function battlements(
  s: Solid,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  y: number,
  size: number,
) {
  const n = Math.max(2, Math.round(Math.hypot(x1 - x0, z1 - z0) / (size * 2)));
  s.row(n, [x0, y, z0], [x1, y, z1], (x, _, z) => s.box(x, y, z, size, size * 1.1, size));
}

/** An eight-sided castle tower with a crown of battlements. */
function turret(
  s: Solid,
  x: number,
  z: number,
  r: number,
  h: number,
  stone: string,
  trim: string,
  sides = 8,
) {
  s.ink(stone).lathe(
    x,
    0,
    z,
    [
      [r, 0],
      [r, h],
    ],
    sides,
    false,
    22.5,
  );
  s.ink(trim).lathe(
    x,
    h,
    z,
    [
      [r, 0],
      [r * 1.16, 0.6],
      [r * 1.16, 1.5],
      [0, 1.5],
    ],
    sides,
    false,
    22.5,
  );
  for (let i = 0; i < sides; i += 1) {
    const a = ((i + 0.5) / sides) * Math.PI * 2;
    s.box(x + Math.cos(a) * r, h + 1.5, z + Math.sin(a) * r, r * 0.42, 1, r * 0.42);
  }
  s.ink('#2f2c2a', 0.7);
  for (let i = 0; i < 4; i += 1) {
    for (let y = 2.5; y < h - 3; y += 4.4) {
      const a = (i * Math.PI) / 2;
      const c = r * 0.925 + 0.05;
      s.at(x, 0, z, (-a * 180) / Math.PI, () =>
        s.panes('front', c, 0, 0, 1, y, Math.min(0.9, r * 0.35), 2, true),
      );
    }
  }
}

/** Bangalore Palace: a Tudor castle in weathered granite with green creepers and a red carriage porch. Front is +z. */
export function bangalorePalace() {
  const s = new Solid();
  const stone = '#a59c8c';
  const trim = '#c7bdaa';
  const wood = '#7c3b2e';
  const body = (x: number, z: number, w: number, d: number, h: number) => {
    s.ink(stone)
      .box(x, 0, z, w, h, d)
      .ink(trim)
      .box(x, h, z, w + 0.8, 0.8, d + 0.8, true);
    battlements(s, x - w / 2 + 0.5, z + d / 2, x + w / 2 - 0.5, z + d / 2, h + 0.8, 0.95);
    battlements(s, x - w / 2 + 0.5, z - d / 2, x + w / 2 - 0.5, z - d / 2, h + 0.8, 0.95);
    battlements(s, x + w / 2, z - d / 2 + 0.5, x + w / 2, z + d / 2 - 0.5, h + 0.8, 0.95);
    battlements(s, x - w / 2, z - d / 2 + 0.5, x - w / 2, z + d / 2 - 0.5, h + 0.8, 0.95);
  };
  body(-26, 2, 42, 24, 11);
  body(26, 2, 40, 22, 10.5);
  body(0, 2, 20, 30, 14.5);
  body(-34, -16, 22, 16, 9);
  body(30, -15, 30, 16, 9);
  s.ink('#8c5a43').gable(-26, 12, 2, 36, 4.6, 18, 5).gable(26, 11.4, 2, 34, 4.4, 17, 5);
  for (const [x, z, r, h] of [
    [-9.5, 17, 2.5, 19],
    [9.5, 17, 2.5, 19],
    [-4.6, 17.6, 1.5, 17],
    [4.6, 17.6, 1.5, 17],
    [-47, 14, 2.9, 16],
    [-47, -10, 2.3, 14],
    [-15, 14, 2, 14],
    [16, 13, 2, 14],
    [46, 13, 2.9, 16],
    [46, -9, 2.3, 14],
    [30, 13.4, 1.6, 13],
    [-31, 14.4, 1.6, 13],
    [-9.5, -13, 2.2, 18],
    [9.5, -13, 2.2, 18],
  ] as const)
    turret(s, x, z, r, h, stone, trim);
  // the square keep
  s.ink(stone).box(18, 0, -6, 8.4, 24, 8.4).ink(trim).box(18, 24, -6, 9.6, 1, 9.6, true);
  for (const a of [-1, 1])
    for (const b of [-1, 1]) turret(s, 18 + a * 4.3, -6 + b * 4.3, 0.85, 26.5, stone, trim, 6);
  s.ink('#8e3a2c')
    .cylinder(18, 25, -6, 0.1, 7, 5)
    .quad([18, 30, -6], [21, 30.2, -6], [21, 31.8, -6], [18, 32, -6])
    .quad([21, 30.2, -6], [18, 30, -6], [18, 32, -6], [21, 31.8, -6]);
  s.ink('#2f2c2a', 0.75);
  for (const y of [1.6, 6.4])
    s.panes('front', 14.06, -43, -19, 7, y, 1.9, 2.9, true).panes(
      'front',
      13.06,
      20,
      43,
      7,
      y,
      1.9,
      2.9,
      true,
    );
  s.panes('front', 17.06, -2.4, 2.4, 2, 8.4, 2, 3.6, true);
  // the porch
  s.ink(wood).box(0, 5.4, 22, 11, 0.8, 9, true).gable(0, 6.2, 22, 11.6, 2.6, 9.6, 2);
  for (const x of [-4.9, 4.9]) for (const z of [18.4, 22, 25.8]) s.box(x, 0, z, 0.6, 5.4, 0.6);
  // creeper on the walls
  s.ink('#4d6a2e');
  for (const [x, w, h] of [
    [-38, 5, 8],
    [-24, 6, 7],
    [-19, 3, 9],
    [22, 5, 8],
    [35, 7, 6.5],
    [41, 3, 8],
  ] as const)
    s.box(x, 0, x < 0 ? 14.05 : 13.05, w, h, 0.35).box(
      x + 0.8,
      h,
      x < 0 ? 14.03 : 13.03,
      w * 0.5,
      1.6,
      0.3,
    );
  return s.geometry();
}

/** Tipu Sultan's Summer Palace: two open floors of carved teak pillars and arches. Front is +z. */
export function tipuPalace() {
  const s = new Solid();
  const teak = '#7a4a2c';
  const dark = '#5b3520';
  const wall = '#c98f55';
  s.ink('#c0b5a2').box(0, 0, 0, 36, 1.2, 35);
  s.ink(wall).box(0, 1.2, 0, 24, 8.8, 16);
  s.ink(dark).box(0, 5.3, 0, 32, 0.5, 31, true).box(0, 10.4, 0, 35, 0.5, 34, true);
  s.ink('#8c5a43').gable(0, 10.9, 0, 35.6, 3.2, 34.6, 9);
  for (const f of [0, 1]) {
    const y = 1.2 + f * 4.6;
    for (const k of [-1, 1])
      for (const row of [15.4, 11.4])
        s.row(9, [-15, y, k * row], [15, y, k * row], (x, _, z, i) => {
          s.ink(teak)
            .box(x, y, z, 0.95, 0.6, 0.95)
            .cylinder(x, y + 0.6, z, 0.3, 2.3, 8, 0.25)
            .box(x, y + 2.9, z, 0.8, 0.35, 0.8);
          if (i < 8) {
            // scalloped arch to the next pillar
            for (const [a, b] of [
              [0.55, 2.9],
              [1.1, 3.35],
              [1.875, 3.6],
              [2.65, 3.35],
              [3.2, 2.9],
            ] as const)
              s.ink(dark).box(x + a, y + b, z, 0.75, 4.25 - b, 0.28);
          }
        });
    for (const k of [-1, 1])
      s.row(7, [k * 15, y, -11], [k * 15, y, 11], (x, _, z) =>
        s
          .ink(teak)
          .box(x, y, z, 0.95, 0.6, 0.95)
          .cylinder(x, y + 0.6, z, 0.3, 2.6, 8, 0.25),
      );
    if (f === 1)
      for (const k of [-1, 1])
        s.ink(dark)
          .box(0, y, k * 15.5, 30, 0.9, 0.16)
          .box(k * 15.2, y, 0, 0.16, 0.9, 30);
  }
  s.ink('#3b2417', 0.35);
  for (const y of [1.3, 5.9])
    s.panes('front', 8.06, -9, 9, 5, y, 2, 2.6, true).panes(
      'back',
      -8.06,
      -9,
      9,
      5,
      y,
      2,
      2.6,
      true,
    );
  return s.geometry();
}

/** What is left of Bangalore Fort: the Delhi Gate, thick granite walls and round bastions. */
export function bangaloreFort() {
  const s = new Solid();
  const g = '#a8977f';
  const wall = (x: number, z: number, w: number, d: number, h: number) => {
    s.ink(g).taper(x, 0, z, w, h, d, w * (w > d ? 1 : 0.72), d * (w > d ? 0.72 : 1));
    const along = w > d;
    const n = Math.floor((along ? w : d) / 2.6);
    s.ink('#b6a68d').row(
      n,
      along ? [x - w / 2 + 1, h, z] : [x, h, z - d / 2 + 1],
      along ? [x + w / 2 - 1, h, z] : [x, h, z + d / 2 - 1],
      (a, y, b) => s.box(a, y, b, along ? 1.5 : 1, 1.3, along ? 1 : 1.5),
    );
  };
  wall(-30, 34, 36, 5, 9);
  wall(30, 34, 36, 5, 9);
  wall(-48, 4, 5, 58, 9);
  wall(48, 4, 5, 58, 9);
  wall(-24, -26, 48, 5, 7.5);
  for (const [x, z, r] of [
    [-48, 34, 8],
    [48, 34, 8],
    [-11, 36, 6.4],
    [11, 36, 6.4],
    [-48, -26, 7],
  ] as const) {
    s.ink(g)
      .lathe(
        x,
        0,
        z,
        [
          [r, 0],
          [r * 0.86, 10.5],
        ],
        18,
      )
      .ink('#b6a68d')
      .cylinder(x, 10.5, z, r * 0.9, 0.6, 18);
    for (let i = 0; i < 12; i += 1)
      s.box(
        x + Math.cos(i * 0.5236) * r * 0.8,
        11.1,
        z + Math.sin(i * 0.5236) * r * 0.8,
        1,
        1.3,
        1,
      );
  }
  s.ink(g).box(0, 0, 36, 13, 12.5, 7).ink('#c6b79c').box(0, 12.5, 36, 14, 0.8, 8, true);
  s.ink('#3a2b1f')
    .panes('front', 39.56, 0, 0, 1, 0, 5, 5.5, true)
    .ink('#c6b79c')
    .panes('front', 39.54, 0, 0, 1, 0, 6.4, 5.6, true);
  // the small temple inside
  s.ink('#d6c7a2')
    .box(8, 0, -2, 12, 4.4, 9)
    .taper(8, 4.4, -2, 6, 6, 5, 2.4, 2)
    .ink('#c9a24a')
    .cylinder(8, 10.4, -2, 0.4, 1.2, 6, 0);
  return s.geometry();
}

/** One of the four watchtowers said to mark how far the city would ever grow: four granite posts under a stone tower. */
export function kempegowdaTower() {
  const s = new Solid();
  const g = '#b9ad99';
  s.ink('#9c917e').box(0, 0, 0, 6.2, 0.9, 6.2);
  for (const x of [-1.5, 1.5])
    for (const z of [-1.5, 1.5]) s.ink(g).box(x, 0.9, z, 0.62, 2.7, 0.62).box(x, 3.3, z, 1, 0.3, 1);
  s.ink('#cbbfa9').box(0, 3.6, 0, 5, 0.42, 5, true).ink(g).box(0, 4.02, 0, 3.7, 0.5, 3.7);
  let [w, y] = [3.3, 4.5];
  for (let i = 0; i < 4; i += 1) {
    s.ink(i % 2 ? '#c4b8a3' : g)
      .taper(0, y, 0, w, 1, w, w * 0.84, w * 0.84)
      .ink('#cfc4af')
      .box(0, y + 1, 0, w * 0.95, 0.2, w * 0.95);
    y += 1.2;
    w *= 0.78;
  }
  s.ink('#d6cbb6')
    .onion(0, y, 0, 0.78, 1.5, 12)
    .ink('#c9a24a')
    .cylinder(0, y + 1.5, 0, 0.1, 0.8, 6, 0);
  return s.geometry();
}

/** The Statue of Prosperity: Kempe Gowda in bronze, 33 m with its base, sword in hand. */
export function kempegowdaStatue() {
  const s = new Solid();
  const b = '#7f6340';
  s.ink('#b8ae9c')
    .box(0, 0, 0, 24, 1.5, 24)
    .box(0, 1.5, 0, 15, 4.5, 13)
    .ink('#cfc5b2')
    .box(0, 6, 0, 16, 0.5, 14, true);
  s.at(0, 6.5, 0, 0, () => {
    s.ink(b);
    for (const k of [-1, 1])
      s.taper(k * 1.7, 0, 0.3, 2.5, 9, 2.7, 2.3, 2.3).box(k * 1.7, 0, 1.1, 2.3, 0.9, 4);
    s.ink('#6f5533')
      .lathe(
        0,
        6.6,
        0,
        [
          [3.9, 0],
          [3.5, 2.6],
          [3, 4.6],
        ],
        14,
      )
      .ink(b)
      .lathe(
        0,
        11,
        0,
        [
          [3, 0],
          [3.3, 2.6],
          [3.9, 5.6],
          [3.2, 7.2],
          [1.3, 7.8],
        ],
        14,
      );
    s.cylinder(0, 18.6, 0, 1.05, 1.1, 10)
      .ink('#775a38')
      .dome(0, 20.6, 0.1, 1.5, 1.8, 14)
      .lathe(
        0,
        19.3,
        0.1,
        [
          [0.7, 0],
          [1.5, 1.3],
        ],
        14,
      )
      .ink(b)
      .onion(0, 21.1, 0, 1.75, 2.6, 14)
      .cylinder(0, 23.4, 0, 0.22, 1.6, 6, 0);
    // arms: one on the shield, one on the sword
    s.at(4, 16.4, 0.3, 0, () =>
      s.lathe(
        0,
        -6.4,
        0,
        [
          [0.75, 0],
          [1.1, 3.4],
          [1.2, 6.4],
        ],
        9,
      ),
    );
    s.at(-4, 16.4, 0.3, 0, () =>
      s.lathe(
        0,
        -6.2,
        0.6,
        [
          [0.75, 0],
          [1.1, 3.4],
          [1.2, 6.2],
        ],
        9,
      ),
    );
    s.ink('#8f7246').box(-4.3, 0.2, 2.2, 0.34, 11, 0.8).box(-4.3, 10.6, 2.2, 0.5, 0.5, 3);
    s.ink('#6b4c2a').at(4.6, 9.6, 2, 0, () =>
      s.lathe(
        0,
        0,
        0,
        [
          [0.1, -2.3],
          [2.3, 0],
          [0.1, 2.3],
        ],
        14,
      ),
    );
  });
  return s.geometry();
}
