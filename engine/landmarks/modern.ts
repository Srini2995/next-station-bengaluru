import { Solid } from '../solid';

/** M. Chinnaswamy Stadium: an oval bowl, white roofs over half the stands, solar panels on top and six tall lights. */
export function chinnaswamy() {
  const s = new Solid();
  const N = 56;
  const at = (i: number, r: number, k = 0.95): [number, number] => {
    const a = (i / N) * Math.PI * 2;
    return [Math.cos(a) * r, Math.sin(a) * r * k];
  };
  // the grass, the pitch and the ropes
  for (let i = 0; i < N; i += 1) {
    const [a, b] = [at(i, 72), at(i + 1, 72)];
    s.ink(Math.floor(i / 2) % 2 ? '#4f8d3a' : '#5a9a42').tri(
      [0, 0.6, 0],
      [b[0], 0.6, b[1]],
      [a[0], 0.6, a[1]],
    );
  }
  s.ink('#cdb78a').quad([-1.6, 0.7, 11], [1.6, 0.7, 11], [1.6, 0.7, -11], [-1.6, 0.7, -11]);
  const seats = ['#2f63a8', '#d9a11e', '#b8352c', '#2f63a8', '#e5e0d4', '#1f7a4d'];
  for (let i = 0; i < N; i += 1) {
    const sheltered = i % 28 > 3 && i % 28 < 22;
    for (let t = 0; t < 9; t += 1) {
      const [r0, r1] = [77 + t * 3.1, 77 + (t + 1) * 3.1];
      const y = 1.8 + t * 1.6;
      const [a, b, c, d] = [at(i, r0), at(i + 1, r0), at(i + 1, r1), at(i, r1)];
      s.ink(seats[Math.floor(i / 7) % seats.length]!).quad(
        [a[0], y, a[1]],
        [d[0], y, d[1]],
        [c[0], y, c[1]],
        [b[0], y, b[1]],
      );
      s.ink('#b9b4a8').quad(
        [a[0], y - 1.6, a[1]],
        [a[0], y, a[1]],
        [b[0], y, b[1]],
        [b[0], y - 1.6, b[1]],
      );
    }
    const [e, f] = [at(i, 105), at(i + 1, 105)];
    s.ink('#d6d0c3')
      .quad([e[0], -7, e[1]], [f[0], -7, f[1]], [f[0], 17, f[1]], [e[0], 17, e[1]])
      .quad([f[0], 0, f[1]], [e[0], 0, e[1]], [e[0], 17, e[1]], [f[0], 17, f[1]]);
    if (i % 2) {
      const [p, q] = [at(i + 0.15, 105.3), at(i + 0.85, 105.3)];
      for (const y of [2.5, 7.5, 12.5])
        s.ink('#4b5557', 0.5).quad(
          [q[0], y, q[1]],
          [p[0], y, p[1]],
          [p[0], y + 3, p[1]],
          [q[0], y + 3, q[1]],
        );
    }
    if (sheltered) {
      const [a, b, c, d] = [at(i, 84), at(i + 1, 84), at(i + 1, 108), at(i, 108)];
      s.ink(i % 4 ? '#eef0ee' : '#33507a').quad(
        [a[0], 23.5, a[1]],
        [d[0], 21, d[1]],
        [c[0], 21, c[1]],
        [b[0], 23.5, b[1]],
      );
      s.ink('#9ba09e').quad(
        [b[0], 23.2, b[1]],
        [c[0], 20.7, c[1]],
        [d[0], 20.7, d[1]],
        [a[0], 23.2, a[1]],
      );
      if (i % 2) s.ink('#8a8f8d').cylinder(e[0] * 0.99, 17, e[1] * 0.99, 0.5, 4, 6);
    }
  }
  for (let i = 0; i < 6; i += 1) {
    const [x, z] = at(i * (N / 6) + 4, 114);
    s.ink('#9aa09e').cylinder(x, 0, z, 1, 46, 8, 0.6);
    s.at(x, 46, z, (-Math.atan2(z, x) * 180) / Math.PI + 90, () =>
      s
        .ink('#70787a')
        .box(0, 0, 0, 10, 6.5, 0.8)
        .ink('#fffbe8', 1)
        .panes('back', -0.45, -4, 4, 5, 0.6, 1.4, 5.3)
        .panes('front', 0.45, -4, 4, 5, 0.6, 1.4, 5.3),
    );
  }
  return s.geometry();
}

function tower(
  s: Solid,
  x: number,
  z: number,
  w: number,
  d: number,
  h: number,
  wall: string,
  glass: string,
  floor = 3.8,
  cols = 0,
) {
  s.ink(wall).box(x, 0, z, w, h, d);
  const n = Math.floor(h / floor);
  const nx = cols || Math.round(w / 4);
  const nz = Math.round(d / 4);
  s.ink(glass, 0.5);
  for (let f = 0; f < n; f += 1) {
    const y = f * floor + 1;
    s.at(x, 0, z, 0, () => {
      s.panes(
        'front',
        d / 2 + 0.05,
        -w / 2 + w / nx / 2,
        w / 2 - w / nx / 2,
        nx,
        y,
        (w / nx) * 0.76,
        floor * 0.62,
      ).panes(
        'back',
        -d / 2 - 0.05,
        -w / 2 + w / nx / 2,
        w / 2 - w / nx / 2,
        nx,
        y,
        (w / nx) * 0.76,
        floor * 0.62,
      );
      s.panes(
        'right',
        w / 2 + 0.05,
        -d / 2 + d / nz / 2,
        d / 2 - d / nz / 2,
        nz,
        y,
        (d / nz) * 0.76,
        floor * 0.62,
      ).panes(
        'left',
        -w / 2 - 0.05,
        -d / 2 + d / nz / 2,
        d / 2 - d / nz / 2,
        nz,
        y,
        (d / nz) * 0.76,
        floor * 0.62,
      );
    });
  }
}

/** World Trade Center Bengaluru, 128 m: two slim slabs of glass side by side, one a little taller. */
export function worldTradeCenter() {
  const s = new Solid();
  s.ink('#d8d5cc')
    .box(0, 0, 0, 46, 12, 90)
    .ink('#5f7d8a', 0.6)
    .panes('right', 23.06, -40, 40, 15, 2, 4.4, 8)
    .panes('left', -23.06, -40, 40, 15, 2, 4.4, 8);
  tower(s, -7, 2, 15, 58, 128, '#cfd3d2', '#567686', 3.9);
  tower(s, 8.5, -2, 15, 50, 118, '#c4cac9', '#4f6f80', 3.9);
  s.ink('#e6e6e0')
    .box(-7, 128, 2, 16, 1.2, 60)
    .box(8.5, 118, -2, 16, 1.2, 52)
    .ink('#e8ecea')
    .box(0.7, 12, 30, 1.2, 112, 2.2)
    .box(0.7, 12, -26, 1.2, 104, 2.2);
  s.ink('#a9afad').cylinder(-7, 129, 12, 0.25, 11, 6, 0.05);
  return s.geometry();
}

/** UB City: the stepped UB Tower with its helipad, and three sister blocks around a court. */
export function ubCity() {
  const s = new Solid();
  const c = '#d9c9ae';
  const g = '#3f6878';
  s.ink('#cdbfa6').box(0, 0, 0, 138, 7, 92).ink('#d8ccb4').box(0, 7, 0, 134, 0.6, 88);
  s.at(0, 7, 0, 0, () => {
    tower(s, -36, -12, 34, 34, 64, c, g);
    tower(s, -36, -12, 27, 27, 86, c, g);
    tower(s, -36, -12, 20, 20, 101, c, g);
    s.ink('#efe6d2')
      .box(-36, 64, -12, 35, 1.2, 35)
      .box(-36, 86, -12, 28, 1.2, 28)
      .box(-36, 101, -12, 21, 1.2, 21);
    for (const a of [-1, 1])
      for (const b of [-1, 1]) s.taper(-36 + a * 9.4, 102, -12 + b * 9.4, 1.8, 9, 1.8, 0.3, 0.3);
    s.ink('#b9b3a4')
      .cylinder(-36, 102, -12, 4, 6, 16)
      .ink('#8f9696')
      .cylinder(-36, 108, -12, 10.5, 0.8, 24)
      .ink('#f1e9d4')
      .panes('front', 0, 0, 0, 1, 0, 0.01, 0.01);
    tower(s, 18, 20, 60, 26, 49, c, g);
    tower(s, 30, -24, 62, 26, 53, c, g);
    s.ink('#efe6d2').box(18, 49, 20, 61, 1, 27).box(30, 53, -24, 63, 1, 27);
    for (const x of [-4, 18, 40]) s.taper(x, 50, 20, 8, 6, 8, 0.4, 0.4);
    for (const x of [8, 30, 52]) s.taper(x, 54, -24, 8, 6, 8, 0.4, 0.4);
  });
  return s.geometry();
}

/** Jawaharlal Nehru Planetarium: a white dome on a low round building. */
export function planetarium() {
  const s = new Solid();
  s.ink('#d6cfc0')
    .box(-14, 0, 0, 34, 6, 24)
    .ink('#eae4d6')
    .box(-14, 6, 0, 35.4, 0.8, 25.4, true)
    .cylinder(12, 0, 0, 13, 5.6, 28)
    .ink('#d6cfc0')
    .cylinder(12, 5.6, 0, 13.8, 0.7, 28)
    .ink('#f2f1ec')
    .dome(12, 6.3, 0, 10.6, 9.6, 30, 10);
  s.ink('#46565a', 0.6).panes('front', 12.06, -28, -2, 7, 1.2, 2.4, 3.4);
  for (let i = 0; i < 16; i += 1)
    s.ink('#eae4d6').box(
      12 + Math.cos(i * 0.3927) * 13.1,
      0,
      Math.sin(i * 0.3927) * 13.1,
      0.8,
      5.6,
      0.8,
    );
  return s.geometry();
}

/** Sree Kanteerava: the running track and the grey dome of the indoor arena. */
export function kanteerava() {
  const s = new Solid();
  const oval = (r: number, k: number): [number, number][] =>
    Array.from({ length: 40 }, (_, i) => {
      const a = (i / 40) * Math.PI * 2;
      const [c, d] = [Math.cos(a), Math.sin(a)];
      return [c * r, d * r + Math.sign(d) * k];
    });
  const rings = [
    [oval(36, 42), '#4f8a3a'],
    [oval(46, 42), '#b1513a'],
  ] as const;
  const fill = (p: [number, number][], y: number) =>
    p.forEach((a, i) => {
      const b = p[(i + 1) % 40]!;
      s.tri([0, y, 0], [b[0], y, b[1]], [a[0], y, a[1]]);
    });
  s.ink(rings[1][1]);
  fill(rings[1][0], 0.5);
  s.ink(rings[0][1]);
  fill(rings[0][0], 0.6);
  const [inner, outer] = [oval(50, 42), oval(72, 42)];
  for (let i = 0; i < 40; i += 1) {
    const j = (i + 1) % 40;
    for (let t = 0; t < 5; t += 1) {
      const mix = (k: number, n: number): [number, number] => [
        inner[n]![0] + ((outer[n]![0] - inner[n]![0]) * k) / 5,
        inner[n]![1] + ((outer[n]![1] - inner[n]![1]) * k) / 5,
      ];
      const [a, b, c, d] = [mix(t, i), mix(t, j), mix(t + 1, j), mix(t + 1, i)];
      const y = 2 + t * 2;
      s.ink(i % 5 ? '#c9c4b8' : '#4a74a8')
        .quad([a[0], y, a[1]], [d[0], y, d[1]], [c[0], y, c[1]], [b[0], y, b[1]])
        .ink('#aaa598')
        .quad([a[0], y - 2, a[1]], [a[0], y, a[1]], [b[0], y, b[1]], [b[0], y - 2, b[1]]);
    }
    s.ink('#bdb7aa').quad(
      [outer[i]![0], -9, outer[i]![1]],
      [outer[j]![0], -9, outer[j]![1]],
      [outer[j]![0], 11, outer[j]![1]],
      [outer[i]![0], 11, outer[i]![1]],
    );
  }
  for (const [x, z] of [
    [-76, -76],
    [76, -76],
    [-76, 76],
    [76, 76],
  ] as const)
    s.ink('#9aa09e').cylinder(x, 0, z, 0.9, 38, 8, 0.5).ink('#fffbe8', 1).box(x, 38, z, 7, 5, 1);
  s.at(
    -263,
    0,
    93,
    10,
    () =>
      s
        .ink('#c9c2b2')
        .lathe(
          0,
          0,
          0,
          [
            [50, 0],
            [50, 12],
            [52, 12],
            [52, 14],
          ],
          32,
          false,
        )
        .ink('#8fa0a8')
        .dome(0, 14, 0, 50, 17, 36, 8)
        .ink('#dfe3e0')
        .cylinder(0, 30.4, 0, 7, 2, 18),
    [1, 1, 0.84],
  );
  return s.geometry();
}

/** Kempegowda International Airport, Terminal 2: a wide roof on bamboo-wrapped columns with gardens in front, and parked aircraft. */
export function airport() {
  const s = new Solid();
  s.ink('#d9cdb4')
    .box(0, 0, 0, 420, 15, 130)
    .ink('#5c6f5a', 0.7)
    .panes('front', 65.1, -200, 200, 46, 1, 7, 12)
    .panes('back', -65.1, -200, 200, 46, 1, 7, 12);
  s.ink('#c8b283').box(0, 17, 10, 448, 2.4, 176, true);
  s.ink('#b79c66');
  for (let i = 0; i < 23; i += 1) s.box(-216 + i * 19.6, 15.2, 10, 1.4, 1.8, 176);
  for (let i = 0; i < 16; i += 1)
    for (const z of [74, 92]) s.ink('#a98c55').taper(-210 + i * 28, 0, z, 2.2, 17, 2.2, 5.4, 5.4);
  s.ink('#56803a').box(0, 0, 108, 420, 1.2, 16);
  for (let i = 0; i < 26; i += 1)
    s.ink(i % 3 ? '#4e7a35' : '#6b9142').dome(-205 + i * 16.4, 1.2, 108, 5, 6, 8, 4);
  // control tower
  s.ink('#d8d4c9')
    .cylinder(-300, 0, 60, 5, 60, 14, 4)
    .ink('#55727e', 0.7)
    .lathe(
      -300,
      60,
      60,
      [
        [5, 0],
        [9, 4],
        [9.5, 8],
      ],
      16,
    )
    .ink('#eceae2')
    .cylinder(-300, 68, 60, 9.8, 1.4, 16);
  for (let i = 0; i < 9; i += 1)
    s.at(-190 + i * 47, 0, -112, 180, () =>
      plane(s, i % 3 === 0 ? '#c0392b' : i % 3 === 1 ? '#2a4f9c' : '#d98a1f'),
    );
  return s.geometry();
}

/** A single-aisle airliner, 37 m long, nose to -z. */
export function plane(s: Solid, tail: string) {
  s.at(0, 4, 0, 0, () => {
    s.ink('#f3f4f2');
    s.at(0, 0, 0, 0, () => {
      const shape = [
        [0.2, 18.5],
        [1.2, 17.4],
        [1.9, 14.5],
        [1.95, -8],
        [1.3, -14],
        [0.3, -18.5],
      ] as const;
      for (let i = 0; i + 1 < shape.length; i += 1)
        for (let k = 0; k < 12; k += 1) {
          const [a, b] = [(k / 12) * Math.PI * 2, ((k + 1) / 12) * Math.PI * 2];
          const [[r0, z0], [r1, z1]] = [shape[i]!, shape[i + 1]!];
          s.quad(
            [Math.cos(a) * r0, Math.sin(a) * r0, -z0],
            [Math.cos(b) * r0, Math.sin(b) * r0, -z0],
            [Math.cos(b) * r1, Math.sin(b) * r1, -z1],
            [Math.cos(a) * r1, Math.sin(a) * r1, -z1],
          );
        }
    });
    for (const k of [-1, 1]) {
      const wing = (
        y: number,
      ): readonly [
        readonly [number, number, number],
        readonly [number, number, number],
        readonly [number, number, number],
        readonly [number, number, number],
      ] => [
        [k * 1.6, y, -3.5],
        [k * 17, y + 1, 4.2],
        [k * 17, y + 1, 5.8],
        [k * 1.6, y, 3.2],
      ];
      const [a, b, c, d] = wing(-0.6);
      s.ink('#dfe2e0');
      if (k > 0) s.quad(a, d, c, b).quad(a, b, c, d);
      else s.quad(a, b, c, d).quad(a, d, c, b);
      s.ink('#c9cdcb').box(k * 5.6, -2.3, -2.4, 1.7, 1.7, 3.8);
      s.ink('#dfe2e0').box(k * 3.2, 0.9, 16.2, 5.6, 0.2, 2.2);
    }
    s.ink(tail)
      .quad([0.15, 1.2, 12], [0.15, 1.2, 17.6], [0.1, 7.4, 18.6], [0.1, 7.4, 16.4])
      .quad([-0.15, 1.2, 17.6], [-0.15, 1.2, 12], [-0.1, 7.4, 16.4], [-0.1, 7.4, 18.6]);
    s.ink('#55595b')
      .box(0, -4, -12, 0.5, 2.4, 0.8)
      .box(2.6, -4, 2, 0.6, 3, 1)
      .box(-2.6, -4, 2, 0.6, 3, 1);
  });
}
