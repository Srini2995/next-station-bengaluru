import { Solid } from '../solid';

const GRANITE = '#cfc6b6';
const PALE = '#ddd5c6';
const DARK = '#57524a';

/** Fluted stone columns holding a beam. */
function colonnade(
  s: Solid,
  x0: number,
  x1: number,
  z: number,
  y: number,
  h: number,
  count: number,
  r: number,
  colour = PALE,
) {
  s.ink(colour);
  s.row(count, [x0, y, z], [x1, y, z], (x) => {
    s.box(x, y, z, r * 2.7, r * 0.9, r * 2.7)
      .cylinder(x, y + r * 0.9, z, r, h - r * 2.2, 10, r * 0.86)
      .box(x, y + h - r * 1.3, z, r * 2.9, r * 1.3, r * 2.9);
  });
}

/** Small domed pavilion, as used on the corners of temple towers. */
function chhatri(s: Solid, x: number, y: number, z: number, r: number, dome: string) {
  s.ink(PALE);
  for (let i = 0; i < 6; i += 1) {
    const a = (i * Math.PI) / 3;
    s.cylinder(x + Math.cos(a) * r * 0.85, y, z + Math.sin(a) * r * 0.85, r * 0.1, r * 1.1, 6);
  }
  s.cylinder(x, y + r * 1.1, z, r * 1.15, r * 0.18, 12)
    .ink(dome)
    .onion(x, y + r * 1.28, z, r * 0.92, r * 1.25, 12)
    .ink('#c9a24a')
    .cylinder(x, y + r * 2.45, z, r * 0.07, r * 0.5, 5);
}

/** Vidhana Soudha: four floors of grey granite, a porch with twelve tall columns, a domed centre and four corner domes. Front is +z. */
export function vidhanaSoudha(w = 213, d = 100) {
  const s = new Solid();
  const h = 23;
  s.ink('#b9b0a0').box(0, 0, 0, w + 4, 2.2, d + 4);
  const wing = (x: number, z: number, ww: number, dd: number) => {
    s.ink(GRANITE)
      .box(x, 2.2, z, ww, h - 2.2, dd)
      .ink(PALE)
      .box(x, h, z, ww + 2.6, 1.1, dd + 2.6, true)
      .box(x, h + 1.1, z, ww + 0.6, 1.5, dd + 0.6);
    for (const f of [0, 1, 2, 3])
      s.ink(PALE).box(x, 2.2 + f * 5.2 + 4.5, z, ww + 1.1, 0.45, dd + 1.1);
  };
  // a long front and back joined by three wings around two courts
  wing(0, d / 2 - 12, w, 24);
  wing(0, -d / 2 + 11, w, 22);
  for (const x of [-w / 2 + 11, 0, w / 2 - 11]) wing(x, 0, 22, d - 40);
  s.ink('#3a3a36', 0.55);
  for (const f of [0, 1, 2, 3]) {
    const y = 3.6 + f * 5.2;
    for (const [a, b, n] of [
      [-w / 2 + 5, -24, 17],
      [24, w / 2 - 5, 17],
    ] as const)
      s.panes('front', d / 2 + 0.06, a, b, n, y, 2.5, f === 3 ? 2 : 2.8, f === 3);
    s.panes('back', -d / 2 - 0.06, -w / 2 + 5, w / 2 - 5, 38, y, 2.5, 2.8);
    s.panes('right', w / 2 + 0.06, -d / 2 + 6, d / 2 - 6, 16, y, 2.5, 2.8);
    s.panes('left', -w / 2 - 0.06, -d / 2 + 6, d / 2 - 6, 16, y, 2.5, 2.8);
  }
  // the great steps and the porch
  for (let i = 0; i < 12; i += 1)
    s.ink(i % 2 ? '#c4bbab' : '#b7ae9e').box(
      0,
      i * 0.55,
      d / 2 + 19 - i * 1.05,
      62 - i * 0.4,
      0.55,
      14,
    );
  s.ink(GRANITE).box(0, 0, d / 2 + 3, 50, 6.6, 12);
  colonnade(s, -21.5, 21.5, d / 2 + 8, 6.6, 15.4, 12, 1.05);
  s.ink(DARK, 0.25).box(0, 6.6, d / 2 + 0.4, 44, 14.6, 1);
  s.ink('#6d4c31', 0.3).panes('front', d / 2 + 1, -15, 15, 5, 6.8, 3.4, 6.4, true);
  s.ink(PALE)
    .box(0, 22, d / 2 + 3, 52, 2.4, 14, true)
    .box(0, 24.4, d / 2 + 2.4, 48, 3.2, 12);
  s.ink('#8a8070').panes('front', d / 2 + 8.46, 0, 0, 1, 25, 34, 1.5);
  s.ink('#b99236')
    .box(0, 27.6, d / 2 + 6, 3, 3.4, 1.6)
    .cylinder(0, 31, d / 2 + 6, 0.8, 1.6, 8);
  // the centre: a square tower, a ring of columns and the big dome with the lion capital
  s.ink(GRANITE)
    .box(0, 24, d / 2 - 14, 30, 7, 26)
    .ink(PALE)
    .box(0, 31, d / 2 - 14, 32, 1, 28, true);
  s.ink(GRANITE).lathe(
    0,
    32,
    d / 2 - 14,
    [
      [11, 0],
      [11, 1.4],
      [9.3, 1.4],
      [9.3, 6.4],
      [11, 6.4],
      [11, 7.6],
    ],
    24,
    false,
  );
  for (let i = 0; i < 24; i += 1) {
    const a = (i * Math.PI) / 12;
    s.ink(PALE).cylinder(Math.cos(a) * 10.3, 33.4, d / 2 - 14 + Math.sin(a) * 10.3, 0.42, 5, 6);
  }
  s.ink(PALE).dome(0, 39.6, d / 2 - 14, 9.4, 8.6, 28, 9);
  s.ink('#b99236')
    .cylinder(0, 48, d / 2 - 14, 1.5, 1.2, 12, 1.2)
    .cylinder(0, 49.2, d / 2 - 14, 0.9, 2, 10, 1.3)
    .cylinder(0, 51.2, d / 2 - 14, 1.3, 1.5, 10, 0.5);
  for (const x of [-w / 2 + 12, w / 2 - 12])
    for (const z of [d / 2 - 12, -d / 2 + 12]) {
      s.ink(GRANITE)
        .box(x, h + 2, z, 15, 4, 15)
        .ink(PALE)
        .box(x, h + 6, z, 16.5, 0.8, 16.5, true);
      chhatri(s, x, h + 6.8, z, 4.6, '#d8cfbf');
    }
  for (const x of [-62, -40, 40, 62]) chhatri(s, x, h + 2.6, d / 2 - 12, 2.3, '#d8cfbf');
  return s.geometry();
}

/** Vikasa Soudha, built in 2005 to match its neighbour. */
export function vikasaSoudha() {
  const s = new Solid();
  s.at(0, 0, 0, 0, () => {
    const [w, d, h] = [118, 84, 21];
    s.ink('#b9b0a0').box(0, 0, 0, w + 3, 1.8, d + 3);
    for (const [x, z, a, b] of [
      [0, d / 2 - 11, w, 22],
      [0, -d / 2 + 11, w, 22],
      [-w / 2 + 11, 0, 22, d - 40],
      [w / 2 - 11, 0, 22, d - 40],
    ] as const)
      s.ink(GRANITE)
        .box(x, 1.8, z, a, h, b)
        .ink(PALE)
        .box(x, h + 1.8, z, a + 2.4, 1, b + 2.4, true);
    s.ink('#3a3a36', 0.55);
    for (const f of [0, 1, 2, 3])
      for (const [face, o, r, n] of [
        ['front', d / 2 + 0.06, w / 2 - 5, 20],
        ['back', -d / 2 - 0.06, w / 2 - 5, 20],
        ['left', -w / 2 - 0.06, d / 2 - 5, 14],
        ['right', w / 2 + 0.06, d / 2 - 5, 14],
      ] as const)
        s.panes(face, o, -r, r, n, 3.2 + f * 5, 2.5, 2.7);
    colonnade(s, -14, 14, d / 2 + 5, 1.8, 17, 8, 0.95);
    s.ink(PALE)
      .box(0, 18.8, d / 2 + 1, 34, 2.6, 11, true)
      .box(0, 21.4, d / 2 - 8, 22, 6, 18)
      .dome(0, 27.4, d / 2 - 8, 7, 6.6, 22);
    for (const x of [-w / 2 + 11, w / 2 - 11])
      for (const z of [-d / 2 + 11, d / 2 - 11]) chhatri(s, x, h + 2.8, z, 3.6, '#d8cfbf');
  });
  return s.geometry();
}

/** Attara Kacheri, the High Court: two floors of Pompeian red with white trim and rows of Ionic columns. */
export function highCourt() {
  const s = new Solid();
  const red = '#86453a';
  const white = '#eee4d4';
  const [w, d, h] = [262, 42, 13.5];
  const block = (x: number, ww: number, dd: number, hh: number) => {
    s.ink(red)
      .box(x, 0, 0, ww, hh, dd)
      .ink(white)
      .box(x, 6.2, 0, ww + 0.8, 0.6, dd + 0.8)
      .box(x, hh, 0, ww + 2, 0.9, dd + 2, true)
      .ink(red)
      .box(x, hh + 0.9, 0, ww, 1.2, dd);
  };
  block(0, w, d * 0.72, h);
  for (const x of [-w / 2 + 14, 0, w / 2 - 14]) block(x, x === 0 ? 46 : 28, d, h + 1.6);
  s.ink('#f4ead9', 0.15);
  for (const y of [1.2, 7.6])
    for (const k of ['front', 'back'] as const) {
      const z = (k === 'front' ? 1 : -1) * (d * 0.36 + 0.06);
      for (const [a, b] of [
        [-w / 2 + 32, -28],
        [28, w / 2 - 32],
      ] as const)
        s.ink(white)
          .panes(k, z, a, b, 24, y - 0.3, 2.3, 3.5, true)
          .ink('#3c2b25', 0.5)
          .panes(k, z * 1.003, a, b, 24, y, 1.7, 3.1, true);
    }
  for (const k of [-1, 1])
    for (const x of [-w / 2 + 14, 0, w / 2 - 14]) {
      const span = x === 0 ? 19 : 11;
      colonnade(
        s,
        x - span,
        x + span,
        k * (d / 2 + 4),
        1.4,
        h - 0.6,
        x === 0 ? 10 : 6,
        0.62,
        white,
      );
      s.ink('#c9bba6').box(x, 0, k * (d / 2 + 3), span * 2 + 5, 1.4, 9);
      s.ink(white).box(x, h + 0.8, k * (d / 2 + 2.6), span * 2 + 4, 1.5, 8, true);
      if (x === 0)
        s.at(x, h + 2.3, k * (d / 2 + 2.6), 0, () =>
          s
            .ink(red)
            .gable(0, 0, 0, span * 2 + 3, 0.01, 8)
            .ink(white)
            .tri([-span - 2, 0, 4 * k], [span + 2, 0, 4 * k], [0, 4.6, 4 * k])
            .tri([span + 2, 0, 4 * k], [-span - 2, 0, 4 * k], [0, 4.6, 4 * k]),
        );
    }
  return s.geometry();
}

/** The State Central Library (Seshadri Iyer Memorial Hall): bright red, white trim, a round front porch. */
export function centralLibrary() {
  const s = new Solid();
  const red = '#8d473b';
  const white = '#f0e6d6';
  const roof = (x: number, z: number, w: number, d: number, y: number) =>
    s.ink('#8f4a35').gable(x, y, z, w + 1.6, 3.6, d + 1.6, Math.min(w, d) * 0.45);
  s.ink('#c9bba6').box(0, 0, 0, 44, 1, 30);
  s.ink(red)
    .box(0, 1, -2, 42, 8, 18)
    .box(-15, 1, -3, 12, 9, 26)
    .box(15, 1, -3, 12, 9, 26)
    .box(0, 1, 2, 15, 11, 20);
  s.ink(white)
    .box(0, 9, -2, 43, 0.7, 19, true)
    .box(-15, 10, -3, 13, 0.7, 27, true)
    .box(15, 10, -3, 13, 0.7, 27, true)
    .box(0, 12, 2, 16.4, 0.8, 21.4, true);
  roof(0, -2, 42, 18, 9.7);
  roof(-15, -3, 12, 26, 10.7);
  roof(15, -3, 12, 26, 10.7);
  roof(0, 2, 15, 20, 12.8);
  s.ink(white)
    .panes('front', 12.06, -5, 5, 3, 7.4, 2, 2.6, true)
    .ink('#352a25', 0.7)
    .panes('front', 12.1, -5, 5, 3, 7.5, 1.5, 2.4, true);
  for (const x of [-15, 15])
    s.ink(white)
      .panes('front', 10.06, x - 3.4, x + 3.4, 3, 2.4, 2, 4, true)
      .ink('#352a25', 0.7)
      .panes('front', 10.1, x - 3.4, x + 3.4, 3, 2.6, 1.5, 3.7, true);
  for (const k of ['left', 'right'] as const)
    s.ink(white)
      .panes(k, (k === 'left' ? -1 : 1) * 21.06, -13, 7, 6, 2.4, 2, 4, true)
      .ink('#352a25', 0.7)
      .panes(k, (k === 'left' ? -1 : 1) * 21.1, -13, 7, 6, 2.6, 1.5, 3.7, true);
  for (let i = 0; i <= 8; i += 1) {
    const a = (Math.PI * i) / 8;
    s.ink(white).cylinder(Math.cos(a) * 7.2, 1, 12 + Math.sin(a) * 5.4, 0.42, 6.2, 10, 0.36);
  }
  s.ink(white)
    .lathe(
      0,
      7.2,
      12,
      [
        [8, 0],
        [8, 1],
        [0, 1.1],
      ],
      20,
      false,
      180,
      180,
    )
    .ink(white)
    .lathe(
      0,
      7.2,
      12,
      [
        [8, 0],
        [8, 1],
        [0, 1.1],
      ],
      20,
      false,
      0,
      180,
    );
  return s.geometry();
}

/** Puttanna Chetty Town Hall, 1935: a white classical front with tall columns. Front is +z. */
export function townHall() {
  const s = new Solid();
  const c = '#e9e2d4';
  s.ink('#cfc6b6').box(0, 0, 0, 48, 1.6, 30);
  for (let i = 0; i < 8; i += 1) s.box(0, i * 0.3, 21 - i * 0.7, 26, 0.3, 6);
  s.ink(c)
    .box(0, 1.6, -2, 46, 12, 24)
    .ink('#f4eee2')
    .box(0, 13.6, -2, 47.6, 1, 25.6, true)
    .ink(c)
    .box(0, 14.6, -2, 44, 1.6, 22);
  colonnade(s, -10.5, 10.5, 12.5, 2.2, 11.4, 8, 0.62, '#f4eee2');
  s.ink('#f4eee2')
    .box(0, 13.6, 11.6, 25, 1.5, 6, true)
    .quad([-12.5, 15.1, 14.6], [12.5, 15.1, 14.6], [0, 19.6, 14.6], [0, 19.6, 14.6])
    .gable(0, 15.1, 10.6, 0.1, 0.1, 0.1);
  s.at(0, 15.1, 10.6, 90, () => s.gable(0, 0, 0, 8, 4.5, 25));
  s.ink('#39413f', 0.6);
  for (const y of [3, 8.6])
    for (const [a, b] of [
      [-20, -14],
      [14, 20],
    ] as const)
      s.panes('front', 10.06, a, b, 3, y, 1.7, 3.4, true);
  for (const k of ['left', 'right'] as const)
    for (const y of [3, 8.6])
      s.panes(k, (k === 'left' ? -1 : 1) * 23.06, -11, 7, 7, y, 1.7, 3.4, true);
  return s.geometry();
}

/** The main building of the Indian Institute of Science: grey granite wings and a tall central tower. Front is +z. */
export function iisc() {
  const s = new Solid();
  const g = '#a9a397';
  s.ink(g)
    .box(0, 0, 0, 92, 11, 18)
    .ink('#c8c1b3')
    .box(0, 11, 0, 93.4, 0.9, 19.4, true)
    .ink(g)
    .box(0, 11.9, 0, 91, 1, 17);
  for (const x of [-40, 40])
    s.ink(g).box(x, 0, 0, 13, 13, 23).ink('#c8c1b3').box(x, 13, 0, 14, 0.9, 24, true);
  s.ink(g).box(0, 0, 1, 20, 17, 24).ink('#c8c1b3').box(0, 17, 1, 21.4, 1, 25.4, true);
  s.ink(g)
    .box(0, 18, 0, 12, 13, 12)
    .ink('#c8c1b3')
    .box(0, 31, 0, 13.2, 1, 13.2, true)
    .ink(g)
    .box(0, 32, 0, 9.6, 5, 9.6)
    .ink('#c8c1b3')
    .box(0, 37, 0, 10.6, 0.8, 10.6, true)
    .ink('#b6afa0')
    .dome(0, 37.8, 0, 4.2, 4.4, 16)
    .ink('#8a6f3a')
    .cylinder(0, 42, 0, 0.25, 3, 6);
  for (const k of [-1, 1])
    for (const j of [-1, 1])
      s.ink('#c8c1b3')
        .cylinder(k * 5.4, 32, j * 5.4, 0.8, 4, 8)
        .dome(k * 5.4, 36, j * 5.4, 0.8, 1);
  s.ink('#353834', 0.55);
  for (const y of [1.4, 6.4])
    for (const [a, b] of [
      [-31, -13],
      [13, 31],
    ] as const)
      s.panes('front', 9.06, a, b, 7, y, 1.8, 3, true).panes(
        'back',
        -9.06,
        a,
        b,
        7,
        y,
        1.8,
        3,
        true,
      );
  s.panes('front', 13.06, -6, 6, 3, 1.4, 2.6, 8, true)
    .panes('front', 6.06, -3, 3, 2, 21, 1.8, 6, true)
    .panes('right', 6.06, -3, 3, 2, 21, 1.8, 6, true)
    .panes('left', -6.06, -3, 3, 2, 21, 1.8, 6, true);
  return s.geometry();
}
