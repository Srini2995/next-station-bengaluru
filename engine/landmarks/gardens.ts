import { Solid } from '../solid';

/** Lalbagh's Glass House: a cross of iron and glass begun in 1889, with two stepped roofs and arched ends. The long arm runs along z. */
export function glassHouse() {
  const s = new Solid();
  const iron = '#2f6b4f';
  const glass = '#cfe3dc';
  const arm = (length: number, turn: number) =>
    s.at(0, 0, 0, turn, () => {
      const W = 11;
      const L = length / 2;
      // a low outer roof, a band of windows, then a curved upper roof
      const shape: readonly [number, number][] = [
        [W, 0],
        [W, 5],
        [W - 3.6, 7],
        [W - 3.6, 8.8],
        [W - 5.6, 10.8],
        [W - 8.4, 12],
        [0, 12.5],
      ];
      for (let i = 0; i + 1 < shape.length; i += 1) {
        const [[x0, y0], [x1, y1]] = [shape[i]!, shape[i + 1]!];
        const pane = i === 0 || i === 2;
        s.ink(pane ? '#a8cfc4' : glass, pane ? 0.75 : 0.5);
        s.quad([x0, y0, L], [x0, y0, -L], [x1, y1, -L], [x1, y1, L]).quad(
          [-x0, y0, -L],
          [-x0, y0, L],
          [-x1, y1, L],
          [-x1, y1, -L],
        );
      }
      for (const k of [-1, 1]) {
        s.ink('#bcdcd2', 0.8);
        for (let i = 0; i + 1 < shape.length; i += 1) {
          const [[x0, y0], [x1, y1]] = [shape[i]!, shape[i + 1]!];
          const z = k * L;
          if (k > 0) s.quad([-x0, y0, z], [x0, y0, z], [x1, y1, z], [-x1, y1, z]);
          else s.quad([x0, y0, z], [-x0, y0, z], [-x1, y1, z], [x1, y1, z]);
        }
        s.ink(iron);
        for (let i = 0; i < 9; i += 1) {
          const a = (Math.PI * i) / 8;
          s.box(Math.cos(a) * 7, 5 + Math.sin(a) * 6.6, k * (L + 0.1), 0.4, 0.5, 0.3);
        }
        s.box(0, 4.9, k * (L + 0.1), W * 2, 0.3, 0.3).box(0, 8.7, k * (L + 0.1), 15, 0.25, 0.3);
        for (let x = -W; x <= W; x += 2.2) s.box(x, 0, k * (L + 0.1), 0.18, 5, 0.18);
      }
      for (let z = -L; z <= L + 0.01; z += length / Math.round(length / 3.2)) {
        s.ink(iron);
        for (const k of [-1, 1]) {
          s.box(k * (W + 0.05), 0, z, 0.26, 5, 0.26);
          for (let i = 1; i + 1 < shape.length; i += 1) {
            const [[x0, y0], [x1, y1]] = [shape[i]!, shape[i + 1]!];
            const a = [k * x0, y0 + 0.12] as const;
            const b = [k * x1, y1 + 0.12] as const;
            if (k > 0)
              s.quad(
                [a[0], a[1], z + 0.1],
                [a[0], a[1], z - 0.1],
                [b[0], b[1], z - 0.1],
                [b[0], b[1], z + 0.1],
              );
            else
              s.quad(
                [a[0], a[1], z - 0.1],
                [a[0], a[1], z + 0.1],
                [b[0], b[1], z + 0.1],
                [b[0], b[1], z - 0.1],
              );
          }
        }
      }
      s.ink(iron).box(0, 12.4, 0, 0.5, 0.7, length);
      for (const k of [-1, 1])
        s.box(k * (W - 3.6), 8.7, 0, 0.3, 0.3, length).box(k * W, 4.9, 0, 0.35, 0.35, length);
    });
  s.ink('#c9bfae').box(0, 0, 0, 66, 0.5, 30).box(0, 0, 0, 30, 0.5, 84);
  arm(80, 0);
  arm(60, 90);
  // the raised crown over the crossing
  s.ink(glass, 0.6)
    .taper(0, 11.6, 0, 13, 4.6, 13, 6, 6)
    .ink(iron)
    .box(0, 16.2, 0, 6.6, 0.5, 6.6)
    .ink(glass, 0.6)
    .taper(0, 16.7, 0, 5.4, 2.4, 5.4, 0.6, 0.6)
    .ink('#c9a24a')
    .cylinder(0, 19.1, 0, 0.12, 2, 6, 0);
  return s.geometry();
}

/** St. Mary's Basilica: white Gothic towers, pointed windows and a tall front spire. Front is +z. */
export function basilica() {
  const s = new Solid();
  const white = '#ece6da';
  const blue = '#9fb8c6';
  s.ink(white).box(0, 0, -6, 15, 12, 36).ink('#a9563f').gable(0, 12, -6, 0.1, 0.1, 0.1);
  s.at(0, 12, -6, 90, () => s.ink('#b06a4e').gable(0, 0, 0, 36.6, 6.4, 16));
  s.ink(white).box(0, 0, -14, 31, 11, 10);
  s.at(0, 11, -14, 0, () => s.ink('#b06a4e').gable(0, 0, 0, 31.6, 4.6, 11));
  s.ink('#3e4c58', 0.75);
  for (const k of ['left', 'right'] as const)
    s.panes(k, (k === 'left' ? -1 : 1) * 7.56, -5, 10, 5, 3, 1.5, 4.6, true);
  const spire = (x: number, z: number, w: number, h: number, top: number) => {
    s.ink(white)
      .box(x, 0, z, w, h, w)
      .ink(blue)
      .box(x, h * 0.55, z, w + 0.5, 0.5, w + 0.5, true)
      .box(x, h, z, w + 0.7, 0.6, w + 0.7, true);
    for (const a of [-1, 1])
      for (const b of [-1, 1])
        s.ink(white)
          .box(x + a * w * 0.5, 0, z + b * w * 0.5, w * 0.2, h + 1, w * 0.2)
          .taper(x + a * w * 0.5, h + 1, z + b * w * 0.5, w * 0.2, w * 0.7, w * 0.2, 0.03, 0.03);
    s.ink('#d9d2c3')
      .lathe(
        x,
        h + 0.6,
        z,
        [
          [w * 0.52, 0],
          [0.06, top],
        ],
        8,
        false,
        22.5,
      )
      .ink('#c9a24a')
      .box(x, h + 0.6 + top, z, 0.16, 2.2, 0.16)
      .box(x, h + 1.9 + top, z, 1.2, 0.16, 0.16);
    s.ink('#3e4c58', 0.75).panes(
      'front',
      z + w / 2 + 0.06,
      x,
      x,
      1,
      h * 0.62,
      w * 0.36,
      h * 0.2,
      true,
    );
    s.at(x, 0, z, 0, () =>
      s
        .panes('right', w / 2 + 0.06, 0, 0, 1, h * 0.62, w * 0.36, h * 0.2, true)
        .panes('left', -w / 2 - 0.06, 0, 0, 1, h * 0.62, w * 0.36, h * 0.2, true),
    );
  };
  spire(0, 15, 7.4, 24, 20);
  spire(-8.6, 12.4, 4, 13, 10);
  spire(8.6, 12.4, 4, 13, 10);
  spire(-13.5, -14, 3, 11, 7);
  spire(13.5, -14, 3, 11, 7);
  s.ink('#5b3a25')
    .panes('front', 18.78, 0, 0, 1, 0.4, 3, 5, true)
    .ink(blue)
    .panes('front', 18.74, 0, 0, 1, 0.2, 4, 5.4, true);
  s.ink('#5a86a8', 0.9);
  for (let i = 0; i < 12; i += 1) {
    const [a, b] = [(i / 12) * Math.PI * 2, ((i + 1) / 12) * Math.PI * 2];
    s.tri(
      [0, 10.6, 18.8],
      [Math.cos(a) * 1.7, 10.6 + Math.sin(a) * 1.7, 18.8],
      [Math.cos(b) * 1.7, 10.6 + Math.sin(b) * 1.7, 18.8],
    );
  }
  return s.geometry();
}

/** KR Market: the old front with its clock tower, the big concrete hall, and flower sellers under umbrellas. Front is +z. */
export function krMarket() {
  const s = new Solid();
  const c = '#d8c7a2';
  const red = '#a9503a';
  s.ink('#b9ae9b').box(0, 0, -8, 84, 15, 62).ink('#cfc5b1').box(0, 15, -8, 86, 1, 64);
  s.ink('#4b4a45', 0.45);
  for (const y of [1.5, 6.5, 11])
    s.panes('right', 42.06, -36, 20, 12, y, 3.2, 3)
      .panes('left', -42.06, -36, 20, 12, y, 3.2, 3)
      .panes('back', -39.06, -38, 38, 16, y, 3.2, 3);
  s.ink(c)
    .box(0, 0, 34, 74, 9, 15)
    .ink(red)
    .box(0, 9, 34, 75.4, 0.9, 16.4, true)
    .ink(c)
    .box(0, 9.9, 34, 72, 1.2, 14);
  s.ink('#3f2e22', 0.5)
    .panes('front', 41.56, -33, -9, 7, 0, 2.6, 4.4, true)
    .panes('front', 41.56, 9, 33, 7, 0, 2.6, 4.4, true)
    .panes('front', 41.56, -33, 33, 20, 6.3, 1.4, 1.6, true);
  s.ink(c)
    .box(0, 0, 35, 12, 15, 15)
    .ink(red)
    .box(0, 15, 35, 13, 0.8, 16, true)
    .ink(c)
    .box(0, 15.8, 35, 7, 8, 7)
    .ink('#f4eee0', 0.9)
    .panes('front', 38.56, 0, 0, 1, 18.4, 3, 1.4, true)
    .panes('back', 31.44, 0, 0, 1, 18.4, 3, 1.4, true)
    .ink(red)
    .box(0, 23.8, 35, 8, 0.7, 8, true)
    .dome(0, 24.5, 35, 3.5, 4, 14);
  s.ink('#3f2e22').panes('front', 42.56, 0, 0, 1, 0, 5, 6.5, true);
  const petals = ['#f08a00', '#f2c200', '#e9497f', '#f4f0e6', '#c2261c'];
  const shade = ['#2a6bb0', '#d33c2c', '#e6a51b', '#2f8a55', '#7a3f8f'];
  for (let i = 0; i < 34; i += 1) {
    const [x, z] = [
      -36 + (i % 17) * 4.5 + (i % 3) * 0.6,
      46 + Math.floor(i / 17) * 7 + (i % 4) * 0.7,
    ];
    s.ink('#6b5a44')
      .cylinder(x, 0, z, 0.05, 2.5, 4)
      .ink(shade[i % 5]!)
      .lathe(
        x,
        2.1,
        z,
        [
          [1.5, 0],
          [0, 0.7],
        ],
        8,
        false,
      );
    for (let k = 0; k < 3; k += 1)
      s.ink(petals[(i + k) % 5]!).dome(x - 0.9 + k * 0.9, 0, z + 0.6, 0.5, 0.45, 7, 3);
  }
  return s.geometry();
}

/** The Big Banyan, Dodda Alada Mara: one tree, hundreds of hanging roots, over an acre wide. */
export function bigBanyan() {
  const s = new Solid();
  let seed = 7;
  const r = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 150; i += 1) {
    const [a, d] = [r() * Math.PI * 2, Math.sqrt(r()) * 52];
    s.ink(i % 2 ? '#6d5a46' : '#7c6852').cylinder(
      Math.cos(a) * d,
      0,
      Math.sin(a) * d,
      0.25 + r() * 0.5,
      9 + r() * 4,
      6,
      0.3,
    );
  }
  for (let i = 0; i < 120; i += 1) {
    const [a, d] = [r() * Math.PI * 2, Math.sqrt(r()) * 54];
    s.ink(['#35562a', '#44682f', '#2d4b25', '#527a36'][i % 4]!).dome(
      Math.cos(a) * d,
      8.5 + r() * 4 - d * 0.03,
      Math.sin(a) * d,
      6 + r() * 4,
      4 + r() * 3,
      9,
      4,
    );
  }
  return s.geometry();
}
