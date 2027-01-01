import { Solid } from '../solid';

const DARK = '#39434c';

/** A nave with a pitched roof along z. */
function nave(
  s: Solid,
  w: number,
  d: number,
  h: number,
  pitch: number,
  wall: string,
  roof: string,
  z = 0,
) {
  s.ink(wall).box(0, 0, z, w, h, d);
  s.at(0, h, z, 90, () => s.ink(roof).gable(0, 0, 0, d + 0.8, pitch, w + 1.2));
  // The gable ends are wall, not roof.
  for (const k of [-1, 1]) {
    const e = z + (k * d) / 2 + k * 0.42;
    s.ink(wall);
    if (k > 0) s.tri([-w / 2, h, e], [w / 2, h, e], [0, h + pitch, e]);
    else s.tri([w / 2, h, e], [-w / 2, h, e], [0, h + pitch, e]);
  }
}

/** Lancet windows with buttresses between them, on both long sides. */
function bays(
  s: Solid,
  w: number,
  from: number,
  to: number,
  count: number,
  y: number,
  tall: number,
  wide: number,
  wall: string,
  trim: string,
) {
  const step = (to - from) / count;
  for (const k of ['left', 'right'] as const) {
    const x = (k === 'left' ? -1 : 1) * (w / 2);
    s.ink(trim).panes(
      k,
      x * 1.006,
      from + step / 2,
      to - step / 2,
      count,
      y - 0.2,
      wide + 0.5,
      tall + 0.1,
      true,
    );
    s.ink(DARK, 0.7).panes(
      k,
      x * 1.012,
      from + step / 2,
      to - step / 2,
      count,
      y,
      wide,
      tall,
      true,
    );
    s.ink(wall);
    for (let i = 0; i <= count; i += 1) s.box(x * 1.04, 0, from + step * i, 0.9, y + tall, 0.8);
  }
}

/** St. Mark’s Cathedral: cream walls, a Roman porch and a dome, after St. Paul’s. Front is +z. */
export function stMarks() {
  const s = new Solid();
  const [wall, trim, roof] = ['#e9dfc4', '#f6f0de', '#b9b2a2'];
  s.ink('#a79f8f').box(0, 0, 0, 24, 0.8, 50);
  s.at(0, 0.8, 0, 0, () => {
    nave(s, 15, 36, 8, 2.6, wall, roof, -1);
    // Aisles, lower than the nave.
    s.ink(wall);
    for (const k of [-1, 1])
      s.box(k * 9, 0, -1, 4, 5.6, 32)
        .ink(trim)
        .box(k * 9, 5.6, -1, 4.8, 0.5, 32.8, true)
        .ink(wall);
    for (const k of ['left', 'right'] as const) {
      const x = k === 'left' ? -11.03 : 11.03;
      s.ink(trim).panes(k, x, -14, 12, 7, 1.3, 1.9, 2.5, true);
      s.ink(DARK, 0.7).panes(k, x * 1.004, -14, 12, 7, 1.5, 1.4, 2.3, true);
    }
    // The crossing: a drum with windows, and the dome on it.
    s.ink(wall).box(0, 0, -7, 19, 9.6, 13).ink(trim).box(0, 9.6, -7, 20, 0.7, 14, true);
    s.ink(wall).cylinder(0, 10.3, -7, 5.2, 3.6, 24).ink(trim).cylinder(0, 13.9, -7, 5.6, 0.6, 24);
    s.ink(DARK, 0.8);
    for (let i = 0; i < 12; i += 1)
      s.at(0, 0, -7, i * 30, () => s.panes('front', 5.24, 0, 0, 1, 11, 0.9, 1.5, true));
    s.ink('#9fa9a4').dome(0, 14.5, -7, 5.2, 5, 24, 8);
    s.ink(trim).cylinder(0, 19.3, -7, 0.9, 1.5, 10).dome(0, 20.8, -7, 1, 1, 10, 4);
    s.ink('#c9a24a').box(0, 21.8, -7, 0.16, 2, 0.16).box(0, 22.9, -7, 1.1, 0.16, 0.16);
    // The round end behind the altar.
    s.ink(wall).lathe(
      0,
      0,
      -18.5,
      [
        [6, 0],
        [6, 7],
      ],
      14,
      true,
      0,
      180,
    );
    s.ink(roof).lathe(
      0,
      7,
      -18.5,
      [
        [6.4, 0],
        [0, 2.4],
      ],
      14,
      true,
      0,
      180,
    );
    // The porch: a half circle of columns.
    s.ink(trim);
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 6) * Math.PI;
      s.cylinder(Math.cos(a) * 5.2, 0, 17 + Math.sin(a) * 5.2, 0.42, 5.4, 10, 0.36);
    }
    s.lathe(
      0,
      5.4,
      17,
      [
        [5.9, 0],
        [5.9, 1],
        [0, 1.9],
      ],
      20,
      false,
      180,
      180,
    );
    s.ink('#5b3a25').panes('front', 17.1, 0, 0, 1, 0, 2.6, 3.4, true);
    // Two small square towers beside it.
    for (const k of [-1, 1]) {
      s.ink(wall)
        .box(k * 8.2, 0, 15, 4.4, 10.4, 4.4)
        .ink(trim)
        .box(k * 8.2, 10.4, 15, 5, 0.5, 5, true);
      s.ink('#9fa9a4').dome(k * 8.2, 10.9, 15, 1.9, 2.1, 12, 5);
      s.ink(DARK, 0.6).panes('front', 17.24, k * 8.2, k * 8.2, 1, 6, 1.3, 2, true);
    }
  });
  return s.geometry();
}

/** Holy Trinity: a garrison church with a columned porch and a square tower in three steps. Front is +z. */
export function holyTrinity() {
  const s = new Solid();
  s.at(0, 0, 0, 0, () => trinity(s), [1, 1.05, 1.2]);
  return s.geometry();
}

function trinity(s: Solid) {
  const [wall, trim, roof] = ['#ece0bd', '#fbf6e6', '#8b6a55'];
  nave(s, 17, 38, 9, 3.6, wall, roof, -5);
  s.ink(wall).box(0, 0, -20, 25, 8, 9);
  s.at(0, 8, -20, 0, () => s.ink(roof).gable(0, 0, 0, 25.6, 3, 9.8));
  bays(s, 17, -14, 13, 6, 2, 3.6, 1.7, wall, trim);
  // Porch with four columns and a flat triangle above.
  s.ink('#a79f8f').box(0, 0, 19, 15, 0.9, 7).ink(trim);
  s.row(4, [-5.6, 0.9, 21.3], [5.6, 0.9, 21.3], (x, y, z) => s.cylinder(x, y, z, 0.6, 6, 12, 0.5));
  s.box(0, 6.9, 19.4, 14.2, 1, 5.6, true);
  s.at(0, 7.9, 19.4, 90, () => s.gable(0, 0, 0, 5.8, 2.6, 14.6));
  // Tower.
  s.ink(wall).box(0, 0, 13.4, 7.6, 15, 7.6).ink(trim).box(0, 15, 13.4, 8.6, 0.7, 8.6, true);
  s.ink(wall).box(0, 15.7, 13.4, 6.4, 5.4, 6.4).ink(trim).box(0, 21.1, 13.4, 7.2, 0.6, 7.2, true);
  s.ink(wall).box(0, 21.7, 13.4, 5.2, 3.6, 5.2).ink(trim).box(0, 25.3, 13.4, 6, 0.5, 6, true);
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      s.box(a * 2.5, 25.8, 13.4 + b * 2.5, 0.8, 1.2, 0.8).taper(
        a * 2.5,
        27,
        13.4 + b * 2.5,
        0.8,
        1.6,
        0.8,
        0.05,
        0.05,
      );
      s.box(a * 3.7, 15.7, 13.4 + b * 3.7, 0.9, 1.4, 0.9).taper(
        a * 3.7,
        17.1,
        13.4 + b * 3.7,
        0.9,
        1.4,
        0.9,
        0.05,
        0.05,
      );
    }
  for (const i of [0, 90, 180, 270])
    s.at(0, 0, 13.4, i, () => {
      s.ink(DARK, 0.7)
        .panes('front', 3.24, 0, 0, 1, 16.6, 1.8, 2.6, true)
        .panes('front', 2.64, 0, 0, 1, 22.4, 1.3, 1.6, true);
      s.ink('#f4eee0', 0.9).panes('front', 3.84, 0, 0, 1, 11.4, 1.9, 1, true);
    });
  s.ink(wall)
    .cylinder(0, 25.8, 13.4, 1.7, 2.6, 12)
    .ink(trim)
    .cylinder(0, 28.4, 13.4, 2, 0.4, 12)
    .dome(0, 28.8, 13.4, 1.7, 2, 12, 5)
    .ink('#c9a24a')
    .box(0, 30.7, 13.4, 0.14, 1.8, 0.14)
    .box(0, 31.7, 13.4, 1, 0.14, 0.14);
  s.ink('#5b3a25').panes('front', 17.3, 0, 0, 1, 0.9, 2.6, 3.6, true);
}

/** St. Andrew’s: red brick, a steep roof and a pinnacled tower in the middle of the front. Front is +z. */
export function stAndrews() {
  const s = new Solid();
  s.at(0, 0, 0, 0, () => andrews(s), [1, 1.05, 1.2]);
  return s.geometry();
}

function andrews(s: Solid) {
  const [brick, stone, slate] = ['#a8543c', '#d9c7a6', '#6a6f76'];
  nave(s, 11, 31, 7.4, 6.4, brick, slate, -4);
  for (const k of [-1, 1]) {
    s.ink(brick).box(k * 7.4, 0, -4, 4, 4.4, 27);
    s.ink(slate);
    const [a, b] = [k * 9.6, k * 5.4];
    if (k > 0) s.quad([a, 4.3, 9.6], [a, 4.3, -17.6], [b, 6.6, -17.6], [b, 6.6, 9.6]);
    else s.quad([a, 4.3, -17.6], [a, 4.3, 9.6], [b, 6.6, 9.6], [b, 6.6, -17.6]);
  }
  bays(s, 18.8, -16, 8, 6, 1.2, 2.2, 1.3, brick, stone);
  // The great window of the front.

  s.ink(stone);
  s.ink('#efe6d2').panes('front', 16.44, 0, 0, 1, 0, 3.4, 4, true);
  s.ink('#5b3a25').panes('front', 16.48, 0, 0, 1, 0, 2.6, 3.7, true);
  for (const k of [-1, 1])
    s.ink('#efe6d2').panes('front', 11.96, k * 7.2, k * 7.2, 1, 0.6, 1.8, 2.6, true);
  // Tower, 27 m high with its pinnacles.
  s.at(0, 0, 13.4, 0, () => {
    s.ink(brick).box(0, 0, 0, 6, 20, 6);
    s.ink(stone);
    for (const y of [6.4, 12.4, 19.6]) s.box(0, y, 0, 6.6, 0.45, 6.6, true);
    for (const a of [-1, 1])
      for (const b of [-1, 1]) {
        s.ink(brick).box(a * 2.9, 0, b * 2.9, 1.2, 21.4, 1.2);
        s.ink(stone).taper(a * 2.9, 21.4, b * 2.9, 1.3, 4.6, 1.3, 0.06, 0.06);
      }
    s.ink(slate).taper(0, 20, 0, 5.4, 5.4, 5.4, 0.1, 0.1);
    for (const i of [0, 90, 180, 270])
      s.at(0, 0, 0, i, () => {
        s.ink(stone).panes('front', 3.04, 0, 0, 1, 13.4, 2.6, 3.8, true);
        s.ink(DARK, 0.6)
          .panes('front', 3.08, 0, 0, 1, 13.6, 2, 3.6, true)
          .panes('front', 3.08, 0, 0, 1, 8, 1, 2.4, true);
      });
  });
}

/** Infant Jesus Church: a hall that opens like a fan towards the road, under a tall white cross. Front is +z. */
export function infantJesus() {
  const s = new Solid();
  s.at(0, 0, 0, 0, () => infant(s), 0.86);
  return s.geometry();
}

function infant(s: Solid) {
  const [wall, trim] = ['#eef2f2', '#b9512f'];
  const fan = (r: number, a: number): readonly [number, number] => [
    Math.cos(a) * r,
    Math.sin(a) * r - 20,
  ];
  const n = 18;
  const [from, to] = [0.06 * Math.PI, 0.94 * Math.PI];
  for (let i = 0; i < n; i += 1) {
    const [a, b] = [from + ((to - from) * i) / n, from + ((to - from) * (i + 1)) / n];
    const [ax, az] = fan(41, a);
    const [bx, bz] = fan(41, b);
    // The curved wall is mostly glass between white fins.
    s.ink('#4f6f80', 0.7).quad([bx, 0, bz], [ax, 0, az], [ax, 8.4, az], [bx, 8.4, bz]);
    s.ink(wall).quad([bx, 8.4, bz], [ax, 8.4, az], [ax, 10.4, az], [bx, 10.4, bz]);
    s.at(ax, 0, az, (-(a - Math.PI / 2) * 180) / Math.PI, () => s.box(0, 0, 0, 0.7, 11, 2));
    // The roof rises towards the altar.
    s.ink(i % 2 ? '#8a5a3c' : '#835336').tri(
      [bx * 1.03, 10.4, bz + 0.8],
      [ax * 1.03, 10.4, az + 0.8],
      [0, 17, -18],
    );
  }
  const [lx, lz] = fan(41, to);
  const [rx, rz] = fan(41, from);
  s.ink(wall);
  s.quad([rx, 0, rz], [0, 0, -23], [0, 17, -23], [rx, 10.4, rz]).quad(
    [0, 0, -23],
    [lx, 0, lz],
    [lx, 10.4, lz],
    [0, 17, -23],
  );
  s.ink('#a9523d')
    .tri([0, 17, -23], [lx, 10.4, lz], [0, 17, -18])
    .tri([rx, 10.4, rz], [0, 17, -23], [0, 17, -18]);
  // Porch and bell tower.
  s.ink(wall).box(0, 0, 21.6, 13, 6.4, 5).ink(trim).box(0, 6.4, 21.6, 14, 0.5, 6, true);
  s.ink('#5b3a25').panes('front', 24.16, -3.6, 3.6, 3, 0, 2.2, 3.4, true);
  for (const k of [-1, 1]) s.ink('#7fbbe0').taper(k * 9.5, 0, 20.5, 5, 13, 1.2, 0.6, 1.2);
  s.ink('#8a5a3c').taper(0, 6.9, 20, 13, 3.4, 7, 7, 3.6);
  s.ink('#e9ecec')
    .taper(0, 10.3, 20, 5.6, 7.6, 3.4, 0.5, 0.5)
    .ink('#c2261c')
    .box(0, 17.9, 20, 0.34, 3.4, 0.34)
    .box(0, 19.6, 20, 1.9, 0.34, 0.34);
}
