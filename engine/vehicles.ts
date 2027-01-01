import { LINE, Solid } from './solid';

/** Vehicles for close up. All of them point along -z and stand on y = 0. One unit is a metre. */

type V2 = readonly [number, number];
type V3 = readonly [number, number, number];

/** Half an outline, from the lower right to the middle of the top, mirrored into a whole ring. */
function ring(z: number | ((y: number) => number), half: readonly V2[]): V3[] {
  const at = typeof z === 'number' ? () => z : z;
  return [
    ...half.map(([x, y]) => [x, y, at(y)] as const),
    ...half
      .slice(0, -1)
      .toReversed()
      .map(([x, y]) => [-x, y, at(y)] as const),
  ];
}

/** Closes the end of a skin, in rows from bottom to top. */
function cap(s: Solid, r: readonly V3[], front: boolean, ink: (row: number) => void) {
  const m = (r.length - 1) / 2;
  for (let k = 0; k < m; k += 1) {
    ink(k);
    const [a, b, c, d] = [r[k]!, r[k + 1]!, r[r.length - 2 - k]!, r[r.length - 1 - k]!];
    if (front) s.quad(a, d, c, b);
    else s.quad(d, a, b, c);
  }
}

/** A round wheel, seen from both sides: tyre, rim and spokes. */
function wheel(s: Solid, x: number, z: number, r: number, width: number, rim: string, spokes = 5) {
  const sides = 20;
  s.wheel(z, r);
  const out = Math.sign(x) || 1;
  const p = (a: number, q: number, off: number): V3 => [
    x + off,
    r + Math.sin(a) * q,
    z + Math.cos(a) * q,
  ];
  for (let i = 0; i < sides; i += 1) {
    const [a, b] = [(i / sides) * Math.PI * 2, ((i + 1) / sides) * Math.PI * 2];
    const [na, nb]: [V3, V3] = [
      [0, Math.sin(a), Math.cos(a)],
      [0, Math.sin(b), Math.cos(b)],
    ];
    s.ink('#1a1b1d').shine(0);
    const h = width / 2;
    const [A, B, C, D] = [p(a, r, -h), p(b, r, -h), p(b, r, h), p(a, r, h)];
    s.tri(A, C, B, [na, nb, nb]).tri(A, D, C, [na, na, nb]);
    for (const side of [1, -1]) {
      const o = side * h;
      const ringOf = (q0: number, q1: number, o0: number, o1: number) => {
        const [e, f, g, k] = [p(a, q0, o0), p(b, q0, o0), p(b, q1, o1), p(a, q1, o1)];
        if (side > 0) s.quad(e, k, g, f);
        else s.quad(e, f, g, k);
      };
      ringOf(r, r * 0.68, o, o + side * 0.012);
      if (side !== out && Math.abs(x) > 0.05) continue;
      s.ink(rim).shine(0.3);
      ringOf(r * 0.68, r * 0.6, o + side * 0.012, o);
      const spoke = (i * spokes) % sides < spokes * 1.9;
      if (!spoke) s.ink('#24262a').shine(0);
      ringOf(
        r * 0.6,
        r * 0.2,
        o - side * (spoke ? 0.005 : 0.05),
        o - side * (spoke ? 0.015 : 0.05),
      );
      s.ink(rim).shine(0.3);
      ringOf(r * 0.2, 0.001, o - side * 0.01, o);
    }
  }
  s.shine(0).wheel(0, 0);
}

/** A flat patch on the side of a body, at x, between two places along it and two heights. */
function patch(s: Solid, x: number, z0: number, z1: number, y0: number, y1: number) {
  if (x > 0) s.quad([x, y0, z1], [x, y0, z0], [x, y1, z0], [x, y1, z1]);
  else s.quad([x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]);
}
const both = (draw: (k: 1 | -1) => void) => {
  draw(1);
  draw(-1);
};
/** A patch on the front (-z) or the back. */
function plate(s: Solid, x: number, z: number, w: number, y0: number, y1: number, lean = 0) {
  const [l, r] = [x - w / 2, x + w / 2];
  if (z < 0) s.quad([r, y0, z], [l, y0, z], [l, y1, z + lean], [r, y1, z + lean]);
  else s.quad([l, y0, z], [r, y0, z], [r, y1, z - lean], [l, y1, z - lean]);
}

/** A round lamp on the front. */
function lamp(s: Solid, x: number, y: number, z: number, r: number) {
  for (let i = 0; i < 12; i += 1) {
    const [a, b] = [(i / 6) * Math.PI, ((i + 1) / 6) * Math.PI];
    s.tri(
      [x, y, z - 0.02],
      [x - Math.cos(a) * r, y + Math.sin(a) * r, z],
      [x - Math.cos(b) * r, y + Math.sin(b) * r, z],
    );
  }
}

const LAMP = '#fff3d6';
const TAIL = '#d3180f';
const AMBER = '#ff9a1f';

interface CarShape {
  /** Along the car, front to back: place, half width, bottom, height of the bonnet or belt, and crown. */
  body: readonly (readonly [z: number, w: number, y0: number, y1: number, crown: number])[];
  /** The cabin, front to back: place, belt height and half width, roof height and half width. */
  cabin: readonly (readonly [z: number, yb: number, wb: number, yr: number, wr: number])[];
  /** Which stretches of the cabin are pillars, not glass. */
  pillars: readonly number[];
  wheels: readonly [number, number];
  r: number;
  rails: boolean;
}

function makeCar(c: CarShape, paint: string, number: string) {
  const s = new Solid();
  const rings = c.body.map(([z, w, y0, y1, crown]) => {
    const h = y1 - y0;
    return ring(z, [
      [w * 0.9, y0],
      [w * 0.985, y0 + h * 0.12],
      [w, y0 + h * 0.5],
      [w * 0.985, y0 + h * 0.78],
      [w * 0.93, y0 + h * 0.93],
      [w * 0.8, y1],
      [0, y1 + crown],
    ]);
  });
  const last = rings.length - 2;
  s.skin(
    rings,
    (i, k) => {
      const side = k < 6 ? k : 11 - k;
      s.ink(paint).shine(0.6);
      if (side === 0) s.ink('#1d1f21').shine(0);
      else if (side === 2 && i === 1) s.ink(LAMP, 1).shine(0.6);
      else if (side === 2 && i >= last) s.ink(TAIL, 0.75).shine(0.6);
    },
    44,
  );
  cap(s, rings[0]!, true, (k) => {
    s.shine(0.6);
    if (k === 0) s.ink('#1b1d1f').shine(0);
    else if (k === 1) s.ink(paint);
    else if (k === 2) s.ink('#101214').shine(0.3);
    else s.ink(paint);
  });
  cap(s, rings.at(-1)!, false, (k) => {
    if (k === 0) s.ink('#1b1d1f').shine(0);
    else s.ink(paint).shine(0.6);
  });
  // The cabin.
  const top = c.cabin.map(([z, yb, wb, yr, wr]) => {
    const flat = yr - yb < 0.1;
    return ring(z, [
      [wb, yb - 0.04],
      [wr + (flat ? 0.02 : 0.025), yr - (flat ? 0.01 : 0.1)],
      [wr - 0.08, yr - 0.01],
      [0, yr + 0.03],
    ]);
  });
  const end = top.length - 2;
  s.skin(
    top,
    (i, k) => {
      const side = k < 3 ? k : 5 - k;
      s.ink('#0e1417').shine(1);
      if (side === 1) s.ink(paint).shine(0.6);
      else if (side === 2 && i > 0 && i < end) s.ink(paint).shine(0.6);
      else if (side === 0 && c.pillars.includes(i)) s.ink('#131517').shine(0.3);
    },
    30,
  );
  // Doors, handles and a strip along the sill.
  const beltAt = (z: number) => {
    const i = Math.max(0, c.body.findIndex((b) => b[0] > z) - 1);
    const [p, q] = [c.body[i]!, c.body[i + 1]!];
    const t = (z - p[0]) / (q[0] - p[0]);
    return { w: p[1] + (q[1] - p[1]) * t, y: p[3] + (q[3] - p[3]) * t };
  };
  const mid = (c.wheels[0] + c.wheels[1]) / 2 + 0.05;
  both((k) => {
    for (const z of [c.wheels[0] + 0.5, mid, c.wheels[1] - 0.28]) {
      const b = beltAt(z);
      s.ink('#0d0e0f').shine(0);
      patch(s, k * (b.w + 0.003), z - 0.007, z + 0.007, 0.4, b.y - 0.12);
    }
    for (const z of [mid - 0.24, c.wheels[1] - 0.5]) {
      const b = beltAt(z);
      s.ink('#cfd3d5').shine(0.3);
      patch(s, k * (b.w + 0.012), z - 0.09, z + 0.09, b.y - 0.22, b.y - 0.185);
    }
    const front = beltAt(c.cabin[0]![0] + 0.35);
    s.ink(paint).shine(0.6);
    s.box(k * (front.w + 0.1), front.y + 0.02, c.cabin[0]![0] + 0.35, 0.2, 0.15, 0.1, true);
    if (c.rails) {
      s.ink('#b9bec1').shine(0.3);
      const roof = c.cabin[1]!;
      s.box(k * (roof[4] - 0.08), roof[3], 0.35, 0.05, 0.07, 1.9);
    }
    for (const z of c.wheels) {
      // The dark arch behind each wheel.
      s.ink('#0b0c0d').shine(0);
      const b = beltAt(z);
      const x = k * (b.w + 0.005);
      const R = c.r * 1.17;
      for (let i = 0; i < 14; i += 1) {
        const a = (-0.12 + (i / 14) * 1.24) * Math.PI;
        const e = (-0.12 + ((i + 1) / 14) * 1.24) * Math.PI;
        const o: V3 = [x, c.r, z];
        const [u, v]: [V3, V3] = [
          [x, c.r + Math.sin(a) * R, z + Math.cos(a) * R],
          [x, c.r + Math.sin(e) * R, z + Math.cos(e) * R],
        ];
        if (k > 0) s.tri(o, v, u);
        else s.tri(o, u, v);
      }
      wheel(s, k * (b.w - 0.085), z, c.r, 0.2, '#c2c6c8');
    }
  });
  // Number plates and fog lamps.
  const [f, b] = [c.body[0]!, c.body.at(-1)!];
  s.ink(number).shine(0.1);
  plate(s, 0, f[0] - 0.012, 0.46, f[2] + 0.1, f[2] + 0.21);
  plate(s, 0, b[0] + 0.012, 0.46, b[2] + 0.28, b[2] + 0.39);
  s.ink('#2a2c2f').shine(0);
  for (let i = -3; i <= 3; i += 1)
    plate(s, i * 0.045, f[0] - 0.014, 0.022, f[2] + 0.13, f[2] + 0.18);
  for (let i = -3; i <= 3; i += 1)
    plate(s, i * 0.045, b[0] + 0.014, 0.022, b[2] + 0.31, b[2] + 0.36);
  s.ink('#d5d9db').shine(0.3);
  plate(s, 0, f[0] - 0.01, 0.13, f[3] - 0.15, f[3] - 0.07);
  // The third brake light.
  s.ink(TAIL, 0.7).shine(0);
  plate(s, 0, b[0] + 0.006, 0.3, b[3] - 0.07, b[3] - 0.04);
  return s.geometry();
}

const HATCH: CarShape = {
  body: [
    [-1.92, 0.6, 0.3, 0.64, 0.03],
    [-1.84, 0.77, 0.25, 0.73, 0.04],
    [-1.5, 0.85, 0.22, 0.83, 0.05],
    [-0.95, 0.87, 0.22, 0.94, 0.05],
    [0, 0.875, 0.22, 0.96, 0],
    [1.2, 0.87, 0.22, 0.99, 0],
    [1.62, 0.85, 0.24, 1, 0],
    [1.84, 0.8, 0.27, 0.97, 0],
    [1.92, 0.73, 0.32, 0.88, 0],
  ],
  cabin: [
    [-1.06, 0.94, 0.77, 0.96, 0.72],
    [-0.28, 0.96, 0.81, 1.44, 0.63],
    [0.3, 0.97, 0.82, 1.49, 0.65],
    [0.4, 0.97, 0.82, 1.49, 0.65],
    [1.16, 1, 0.81, 1.46, 0.63],
    [1.3, 1, 0.8, 1.44, 0.62],
    [1.8, 1.0, 0.75, 1.03, 0.68],
  ],
  pillars: [2, 4],
  wheels: [-1.22, 1.2],
  r: 0.31,
  rails: false,
};

const SEDAN: CarShape = {
  body: [
    [-2.18, 0.58, 0.3, 0.6, 0.03],
    [-2.1, 0.76, 0.25, 0.7, 0.04],
    [-1.7, 0.85, 0.22, 0.8, 0.05],
    [-1, 0.87, 0.21, 0.91, 0.05],
    [0, 0.88, 0.21, 0.93, 0],
    [1.2, 0.87, 0.21, 0.95, 0.02],
    [1.85, 0.85, 0.24, 0.96, 0.03],
    [2.12, 0.79, 0.27, 0.94, 0.02],
    [2.2, 0.7, 0.32, 0.84, 0],
  ],
  cabin: [
    [-1.02, 0.91, 0.76, 0.93, 0.72],
    [-0.2, 0.93, 0.8, 1.38, 0.6],
    [0.28, 0.94, 0.81, 1.43, 0.62],
    [0.37, 0.94, 0.81, 1.43, 0.62],
    [0.98, 0.95, 0.8, 1.39, 0.6],
    [1.06, 0.95, 0.8, 1.37, 0.59],
    [1.74, 0.96, 0.72, 0.99, 0.66],
  ],
  pillars: [2, 4],
  wheels: [-1.34, 1.32],
  r: 0.31,
  rails: false,
};

const SUV: CarShape = {
  body: [
    [-2.1, 0.66, 0.36, 0.84, 0.03],
    [-2.02, 0.8, 0.32, 0.94, 0.04],
    [-1.65, 0.88, 0.3, 1.02, 0.05],
    [-0.95, 0.9, 0.28, 1.08, 0.04],
    [0, 0.905, 0.28, 1.09, 0],
    [1.3, 0.9, 0.28, 1.1, 0],
    [1.85, 0.885, 0.31, 1.11, 0],
    [2.04, 0.84, 0.34, 1.09, 0],
    [2.12, 0.77, 0.4, 1, 0],
  ],
  cabin: [
    [-0.98, 1.08, 0.79, 1.1, 0.74],
    [-0.4, 1.08, 0.84, 1.61, 0.67],
    [0.22, 1.09, 0.85, 1.67, 0.69],
    [0.32, 1.09, 0.85, 1.67, 0.69],
    [1.05, 1.1, 0.85, 1.67, 0.69],
    [1.17, 1.1, 0.85, 1.66, 0.69],
    [1.72, 1.1, 0.83, 1.62, 0.67],
    [2, 1.1, 0.79, 1.13, 0.73],
  ],
  pillars: [2, 4],
  wheels: [-1.32, 1.3],
  r: 0.36,
  rails: true,
};

export const hatch = (paint: string = LINE) => makeCar(HATCH, paint, '#f1f1ec');
export const sedan = (paint: string = LINE) => makeCar(SEDAN, paint, '#f1f1ec');
export const suv = (paint: string = LINE) => makeCar(SUV, paint, '#f1f1ec');
/** A taxi: a white sedan. In India taxis carry yellow number plates. */
export const cab = () => makeCar(SEDAN, '#eceee9', '#f0b90b');

/** A person sitting: legs, body, arms reaching forward, and a head or a helmet. */
function rider(
  s: Solid,
  z: number,
  seat: number,
  shirt: string,
  helmet: string | null,
  reach: number,
) {
  s.shine(0).ink('#2b3344');
  both((k) => {
    s.at(k * 0.14, seat - 0.02, z - 0.2, 0, () => s.box(0, 0, 0, 0.15, 0.15, 0.48, true));
    s.at(k * 0.15, seat - 0.45, z - 0.4, 0, () => s.box(0, 0, 0, 0.12, 0.45, 0.14, true));
  });
  const body = (y: number, w: number, d: number, lean: number): V3[] =>
    Array.from({ length: 11 }, (_, i) => {
      const a = (i / 10) * Math.PI * 2;
      return [Math.cos(a) * w, y, z + lean + Math.sin(a) * d] as const;
    });
  s.ink(shirt);
  s.skin(
    [
      body(seat, 0.17, 0.12, 0),
      body(seat + 0.22, 0.18, 0.13, -0.03),
      body(seat + 0.44, 0.22, 0.12, -0.07),
      body(seat + 0.53, 0.12, 0.08, -0.07),
      body(seat + 0.56, 0.04, 0.04, -0.07),
    ],
    () => {},
    80,
  );
  both((k) => {
    const [a, b]: [V3, V3] = [
      [k * 0.24, seat + 0.44, z - 0.07],
      [k * 0.27, seat + 0.24, z - 0.07 - reach],
    ];
    const t = 0.05;
    s.ink(shirt);
    s.quad(
      [a[0] - t, a[1], a[2]],
      [a[0] + t, a[1], a[2]],
      [b[0] + t, b[1], b[2]],
      [b[0] - t, b[1], b[2]],
    );
    s.quad(
      [a[0] + t, a[1], a[2]],
      [a[0] + t, a[1] - 0.1, a[2]],
      [b[0] + t, b[1] - 0.08, b[2]],
      [b[0] + t, b[1], b[2]],
    );
    s.quad(
      [a[0] - t, a[1] - 0.1, a[2]],
      [a[0] - t, a[1], a[2]],
      [b[0] - t, b[1], b[2]],
      [b[0] - t, b[1] - 0.08, b[2]],
    );
  });
  const head = seat + 0.58;
  s.ink('#8a5a3c').cylinder(0, head - 0.06, z - 0.07, 0.055, 0.1, 8);
  s.ink(helmet ?? '#1c1a19').shine(helmet ? 0.6 : 0);
  s.lathe(
    0,
    head,
    z - 0.08,
    [
      [0.07, 0],
      [0.13, 0.05],
      [0.145, 0.13],
      [0.12, 0.22],
      [0.06, 0.27],
      [0, 0.285],
    ],
    12,
  );
  if (helmet)
    s.ink('#0d1012')
      .shine(1)
      .box(0, head + 0.08, z - 0.19, 0.19, 0.09, 0.07);
  else
    s.ink('#8a5a3c')
      .shine(0)
      .box(0, head + 0.03, z - 0.18, 0.15, 0.13, 0.06);
  s.shine(0);
}

/** The city's auto: green below, a yellow hood, three wheels, open sides, and someone driving it. */
export function auto() {
  const s = new Solid();
  const [green, yellow] = ['#0f7a3d', '#f3b70a'];
  wheel(s, 0, -1.04, 0.21, 0.11, '#c9cdcf', 4);
  both((k) => wheel(s, k * 0.56, 0.78, 0.21, 0.12, '#c9cdcf', 4));
  // Mudguard and front shield.
  s.ink(green).shine(0.6);
  const shield = (z: number, w: number, y0: number, y1: number, bulge: number): V3[] => [
    [w, y0, z + bulge],
    [w * 1.02, (y0 + y1) / 2, z + bulge * 0.9],
    [w * 0.94, y1, z + bulge],
    [w * 0.5, y1 + 0.03, z],
    [0, y1 + 0.04, z - 0.03],
    [-w * 0.5, y1 + 0.03, z],
    [-w * 0.94, y1, z + bulge],
    [-w * 1.02, (y0 + y1) / 2, z + bulge * 0.9],
    [-w, y0, z + bulge],
  ];
  s.skin(
    [
      shield(-1.33, 0.1, 0.42, 0.56, 0.02),
      shield(-1.26, 0.2, 0.36, 0.8, 0.05),
      shield(-1.12, 0.36, 0.34, 0.98, 0.12),
      shield(-0.86, 0.5, 0.32, 1.02, 0.1),
      shield(-0.66, 0.56, 0.3, 0.92, 0),
    ],
    () => {},
    70,
  );
  // Floor and the low sides of the cabin.
  s.skin(
    [-0.7, -0.52, 0.2, 0.42, 1.02, 1.2].map((z, i) => {
      const h = [0.62, 0.42, 0.42, 0.86, 0.9, 0.82][i]!;
      const w = [0.57, 0.6, 0.62, 0.64, 0.64, 0.58][i]!;
      return ring(z, [
        [w - 0.04, 0.27],
        [w, 0.34],
        [w, h - 0.04],
        [w - 0.05, h],
        [0, h],
      ]);
    }),
    (i, k) => {
      const side = k < 4 ? k : 7 - k;
      s.ink(side === 3 ? '#1b1d1f' : green).shine(side === 3 ? 0 : 0.6);
      if (side === 0) s.ink('#17181a').shine(0);
      void i;
    },
    40,
  );
  s.ink(yellow).shine(0.5);
  both((k) => patch(s, k * 0.643, -0.5, 1.02, 0.36, 0.4));
  // Seats: the driver's in front, a bench behind.
  s.ink('#23262a').shine(0.1);
  s.box(0, 0.42, -0.3, 0.52, 0.22, 0.34)
    .box(0, 0.86, 0.62, 1.12, 0.1, 0.62)
    .box(0, 0.9, 0.96, 1.12, 0.5, 0.12);
  // Windscreen and its frame.
  s.ink('#0e1417').shine(1);
  s.quad([0.5, 1.03, -0.93], [-0.5, 1.03, -0.93], [-0.49, 1.58, -0.72], [0.49, 1.58, -0.72]);
  s.quad([-0.5, 1.03, -0.92], [0.5, 1.03, -0.92], [0.49, 1.58, -0.71], [-0.49, 1.58, -0.71]);
  s.ink('#17191b').shine(0.3);
  both((k) => {
    s.quad(
      [k * 0.5 + 0.03, 1, -0.945],
      [k * 0.5 - 0.03, 1, -0.945],
      [k * 0.49 - 0.03, 1.62, -0.715],
      [k * 0.49 + 0.03, 1.62, -0.715],
    );
    s.box(k * 0.57, 0.9, 0.36, 0.04, 0.72, 0.04);
  });
  plate(s, 0, -0.942, 1.0, 1.0, 1.05, 0.01);
  // The hood: a soft yellow roof that comes down behind the passengers.
  const hood = (z: number, w: number, top: number, low: number): V3[] =>
    ring(z, [
      [w, low],
      [w, Math.max(low + 0.01, top - 0.16)],
      [w - 0.05, top - 0.05],
      [w - 0.2, top],
      [0, top + 0.035],
    ]);
  s.skin(
    [
      hood(-0.8, 0.53, 1.62, 1.54),
      hood(-0.66, 0.57, 1.7, 1.55),
      hood(0.1, 0.63, 1.79, 1.57),
      hood(0.36, 0.645, 1.8, 1.5),
      hood(0.62, 0.65, 1.79, 0.9),
      hood(1.04, 0.645, 1.74, 0.88),
      hood(1.2, 0.6, 1.62, 0.86),
      hood(1.26, 0.56, 1.42, 0.84),
    ],
    (i) => void s.ink(i === 0 ? '#1a1c1e' : yellow).shine(0.25),
    50,
  );
  s.ink(yellow).shine(0.25);
  cap(s, hood(1.26, 0.56, 1.42, 0.84), false, () => {});
  s.ink('#0e1417').shine(0.95);
  plate(s, 0, 1.268, 0.62, 1.08, 1.34);
  // Lamps, plates and mirrors.
  s.ink('#c9cdcf').shine(0.3);
  lamp(s, 0, 0.8, -1.33, 0.13);
  s.ink(LAMP, 1).shine(0.6);
  lamp(s, 0, 0.8, -1.345, 0.105);
  s.ink('#f0b90b').shine(0);
  plate(s, 0, -1.336, 0.3, 0.5, 0.6);
  plate(s, 0, 1.275, 0.4, 0.6, 0.72);
  s.ink(AMBER, 0.5).shine(0.6);
  both((k) => plate(s, k * 0.3, -1.2, 0.09, 0.82, 0.9));
  s.ink(TAIL, 0.8);
  both((k) => plate(s, k * 0.47, 1.215, 0.16, 0.56, 0.74));
  s.ink('#1a1c1e').shine(0.3);
  both((k) => s.box(k * 0.62, 1.16, -0.84, 0.16, 0.12, 0.03, true));
  rider(s, -0.28, 0.66, '#b9a77c', null, 0.38);
  return s.geometry();
}

/** A scooter with someone on it, in a helmet. */
export function scooter() {
  const s = new Solid();
  wheel(s, 0, -0.66, 0.23, 0.1, '#b9bec1', 5);
  wheel(s, 0, 0.6, 0.23, 0.1, '#b9bec1', 5);
  const shell = (z: number, w: number, y0: number, y1: number): V3[] =>
    ring(z, [
      [w * 0.8, y0],
      [w, (y0 + y1) / 2],
      [w * 0.7, y1],
      [0, y1 + 0.02],
    ]);
  s.ink(LINE).shine(0.6);
  // Tail, floor board and front apron.
  s.skin(
    [
      shell(0.02, 0.15, 0.32, 0.66),
      shell(0.3, 0.19, 0.34, 0.72),
      shell(0.68, 0.17, 0.44, 0.74),
      shell(0.9, 0.06, 0.56, 0.7),
    ],
    () => {},
    75,
  );
  s.skin(
    [
      shell(-0.86, 0.06, 0.42, 0.6),
      shell(-0.62, 0.17, 0.4, 0.86),
      shell(-0.5, 0.2, 0.3, 0.98),
      shell(-0.42, 0.18, 0.28, 0.96),
    ],
    () => {},
    75,
  );
  s.ink('#1c1e20').shine(0).box(0, 0.27, -0.2, 0.3, 0.07, 0.5);
  s.ink('#17181a').shine(0.15).box(0, 0.73, 0.36, 0.28, 0.09, 0.72);
  s.ink('#2a2d30')
    .shine(0.3)
    .box(0, 0.98, -0.5, 0.62, 0.05, 0.07)
    .box(0, 0.96, -0.54, 0.22, 0.13, 0.12);
  both((k) => s.box(k * 0.3, 1.1, -0.46, 0.09, 0.07, 0.02, true));
  s.ink(LAMP, 1).shine(0.6);
  plate(s, 0, -0.875, 0.14, 0.66, 0.78, 0.18);
  plate(s, 0, -0.605, 0.16, 0.99, 1.06);
  s.ink(TAIL, 0.8);
  plate(s, 0, 0.91, 0.14, 0.6, 0.68);
  s.ink('#f1f1ec').shine(0);
  plate(s, 0, 0.84, 0.2, 0.42, 0.54);
  rider(s, 0.26, 0.82, LINE, '#1f2428', 0.5);
  return s.geometry();
}

/** The small goods carrier that delivers everything: a short cab and an open tray with crates. */
export function tempo() {
  const s = new Solid();
  const body = (z: number, w: number, y0: number, y1: number, top: number, wr: number): V3[] =>
    ring(
      (y) => z + Math.max(0, y - y1) * (z < -1.2 ? 0.34 : 0),
      [
        [w * 0.95, y0],
        [w, y0 + 0.12],
        [w, y1],
        [wr, top - 0.08],
        [wr - 0.1, top],
        [0, top + 0.03],
      ],
    );
  const rings = [
    body(-1.86, 0.66, 0.42, 0.98, 1.72, 0.58),
    body(-1.76, 0.73, 0.38, 1.0, 1.78, 0.63),
    body(-1.0, 0.75, 0.36, 1.02, 1.82, 0.66),
    body(-0.66, 0.75, 0.36, 1.02, 1.8, 0.66),
  ];
  s.skin(
    rings,
    (i, k) => {
      const side = k < 5 ? k : 9 - k;
      s.ink(LINE).shine(0.6);
      if (side === 0) s.ink('#1b1d1f').shine(0);
      if (side === 2 && i === 1) s.ink('#0e1417').shine(1);
    },
    40,
  );
  cap(s, rings[0]!, true, (k) => {
    s.ink(LINE).shine(0.6);
    if (k === 0) s.ink('#1b1d1f').shine(0);
    if (k === 2) s.ink('#0e1417').shine(1);
  });
  cap(s, rings.at(-1)!, false, () => void s.ink(LINE).shine(0.6));
  // Tray with sides, and a load under it.
  s.ink('#232629').shine(0).box(0, 0.42, 0.6, 0.9, 0.18, 2.5);
  s.ink(LINE).shine(0.5);
  s.box(0, 0.6, 0.62, 1.5, 0.08, 2.44);
  both((k) => s.box(k * 0.73, 0.68, 0.62, 0.04, 0.34, 2.44));
  s.box(0, 0.68, 1.82, 1.5, 0.34, 0.04).box(0, 0.68, -0.58, 1.5, 0.6, 0.04);
  const crates = ['#a8763e', '#c49a5a', '#7d8a93', '#3d6e57', '#b04a2f', '#a8763e'];
  for (const [i, c] of crates.entries()) {
    s.ink(c).shine(0);
    s.box(
      i % 2 ? 0.35 : -0.35,
      0.68,
      -0.2 + Math.floor(i / 2) * 0.72,
      0.64,
      0.42 + ((i * 7) % 3) * 0.14,
      0.66,
    );
  }
  both((k) => {
    for (const z of [-1.2, 1.1]) {
      s.ink('#0b0c0d').shine(0);
      wheel(s, k * 0.66, z, 0.28, 0.17, '#b9bec1', 5);
    }
    s.ink(LAMP, 1).shine(0.6);
    plate(s, k * 0.48, -1.875, 0.2, 0.68, 0.84);
    s.ink(TAIL, 0.8);
    plate(s, k * 0.62, 1.85, 0.14, 0.5, 0.64);
    s.ink('#1a1c1e')
      .shine(0.3)
      .box(k * 0.84, 1.15, -1.52, 0.12, 0.22, 0.03, true);
  });
  s.ink('#f0b90b').shine(0);
  plate(s, 0, -1.875, 0.44, 0.5, 0.61);
  plate(s, 0, 1.85, 0.44, 0.48, 0.59);
  return s.geometry();
}

/** Dots of a lit sign: a word-like row of amber marks. */
function sign(s: Solid, z: number, w: number, y: number, h: number, color = '#ffab2e') {
  s.ink('#0c0d0e').shine(0.2);
  plate(s, 0, z, w, y, y + h);
  s.ink(color, 1).shine(0);
  const n = Math.floor(w / 0.115);
  for (let i = 1; i < n; i += 1) {
    // Gaps between the words.
    if (i === 5 || i === 11) continue;
    const x = (z < 0 ? 1 : -1) * (w / 2 - (i / n) * w);
    const tall = [1, 0.72, 1, 0.86, 1][i % 5]!;
    plate(s, x, z + Math.sign(z) * 0.006, 0.062, y + h * 0.22, y + h * (0.22 + 0.56 * tall));
  }
}

/** A city bus: 12 m, in the colour of its service, with a door in front and one in the middle. */
export function bus() {
  const s = new Solid();
  const L = 5.98;
  const half = (w: number, tuck = 0): V2[] => [
    [w - 0.05, 0.34],
    [w, 0.46],
    [w, 1.02],
    [w, 1.28],
    [w - 0.012 - tuck * 0.2, 2.42],
    [w - 0.03 - tuck * 0.4, 2.78],
    [w - 0.14 - tuck, 2.98],
    [w - 0.5 - tuck, 3.07],
    [0, 3.12],
  ];
  const nose = (y: number) => Math.max(0, y - 1.1) * 0.075;
  // Bays: glass between slim posts, on both sides.
  const cuts = [-L, -L + 0.14, -L + 0.5];
  const glass = new Set<number>([1]);
  const bay = (from: number, to: number, count: number) => {
    const step = (to - from) / count;
    for (let i = 0; i < count; i += 1) {
      cuts.push(from + step * i + 0.07);
      glass.add(cuts.length - 1);
      cuts.push(from + step * (i + 1));
    }
  };
  bay(-L + 0.5, L - 0.5, 8);
  cuts.push(L - 0.14, L);
  const rings = cuts.map((z, i) => {
    const edge = i === 0 || i === cuts.length - 1;
    const w = edge ? 1.17 : 1.25;
    return ring(i < 2 ? (y) => z + nose(y) : z, half(w, edge ? 0.06 : 0));
  });
  s.skin(
    rings,
    (i, k) => {
      const side = k < 8 ? k : 15 - k;
      s.ink(LINE).shine(0.6);
      if (side === 0) s.ink('#1b1d1f').shine(0);
      else if (side === 2) s.ink('#f4f3ee').shine(0.6);
      else if (side === 3) {
        if (glass.has(i)) s.ink('#0e1417', 0.9).shine(1);
        else s.ink('#15181a').shine(0.6);
      } else if (side >= 5) s.ink('#f1f0ea').shine(0.5);
    },
    34,
  );
  cap(s, rings[0]!, true, (k) => {
    s.ink(LINE).shine(0.6);
    if (k === 0) s.ink('#1b1d1f').shine(0);
    else if (k === 2) s.ink('#f4f3ee').shine(0.6);
    else if (k === 3) s.ink('#0e1417', 0.5).shine(1);
    else if (k >= 4) s.ink('#101315').shine(0.6);
  });
  cap(s, rings.at(-1)!, false, (k) => {
    s.ink(LINE).shine(0.6);
    if (k === 0) s.ink('#1b1d1f').shine(0);
    else if (k === 3) s.ink('#0e1417', 0.5).shine(1);
    else if (k >= 5) s.ink('#f1f0ea');
  });
  sign(s, -L + 0.11, 1.75, 2.46, 0.28);
  // Wipers, lamps and plates.
  s.ink('#0b0c0d').shine(0);
  for (const x of [-0.45, 0.35]) plate(s, x, -L - 0.006, 0.02, 1.3, 1.85, 0.04);
  both((k) => {
    s.ink(LAMP, 1).shine(0.6);
    plate(s, k * 0.88, -L - 0.008, 0.28, 0.66, 0.86);
    s.ink(AMBER, 0.4);
    plate(s, k * 1.06, -L - 0.008, 0.07, 0.66, 0.86);
    s.ink(TAIL, 0.85);
    plate(s, k * 1.02, L + 0.008, 0.16, 0.7, 1.12);
    s.ink(AMBER, 0.4);
    plate(s, k * 1.02, L + 0.008, 0.16, 1.15, 1.25);
    // Mirrors on long arms.
    s.ink('#15171a').shine(0.3);
    s.box(k * 1.36, 2.3, -L - 0.12, 0.28, 0.05, 0.05, true).box(
      k * 1.48,
      1.86,
      -L - 0.14,
      0.17,
      0.48,
      0.09,
      true,
    );
    for (const z of [-3.35, 2.75]) {
      s.ink('#0b0c0d').shine(0);
      const x = k * 1.256;
      for (let i = 0; i < 14; i += 1) {
        const [a, b] = [(i / 14) * Math.PI, ((i + 1) / 14) * Math.PI];
        const [u, v]: [V3, V3] = [
          [x, 0.5 + Math.sin(a) * 0.6, z + Math.cos(a) * 0.6],
          [x, 0.5 + Math.sin(b) * 0.6, z + Math.cos(b) * 0.6],
        ];
        if (k > 0) s.tri([x, 0.5, z], v, u);
        else s.tri([x, 0.5, z], u, v);
      }
      wheel(s, k * 1.13, z, 0.5, 0.28, '#d4d7d8', 7);
    }
  });
  // Doors open to the pavement, which is on the left in India.
  for (const z of [-4.75, -0.35]) {
    s.ink('#dfe2e3').shine(0.3);
    patch(s, -1.262, z - 0.62, z + 0.62, 0.44, 2.44);
    s.ink('#0e1417', 0.85).shine(1);
    patch(s, -1.268, z - 0.54, z - 0.04, 0.62, 2.34);
    patch(s, -1.268, z + 0.04, z + 0.54, 0.62, 2.34);
  }
  s.ink('#f1f1ec').shine(0);
  plate(s, 0, -L - 0.01, 0.52, 0.48, 0.6);
  plate(s, 0, L + 0.01, 0.52, 0.5, 0.62);
  s.ink('#dedfda')
    .shine(0.3)
    .taper(0, 3.08, 1.4, 1.7, 0.24, 2.6, 1.5, 2.3)
    .taper(0, 3.08, -2.6, 1, 0.12, 1, 0.9, 0.9);
  return s.geometry();
}

/** One metro coach: 21.3 m long, 2.9 m wide, 3.7 m high. Brushed steel with a band in the colour of the line. */
export function coach(cabin: boolean) {
  const s = new Solid();
  const [L, W] = [10.65, 1.45];
  const outline = (w: number, drop = 0): V2[] => [
    [w - 0.1, 0.86],
    [w - 0.02, 1.02],
    [w, 1.34],
    [w, 1.78],
    [w, 1.98],
    [w - 0.01, 2.98 - drop * 0.3],
    [w - 0.05, 3.26 - drop * 0.6],
    [w - 0.22, 3.5 - drop],
    [w - 0.62, 3.67 - drop],
    [0, 3.73 - drop],
  ];
  const doors = [-7.4, -2.5, 2.5, 7.4];
  const front = cabin ? -L + 1.75 : -L + 0.12;
  // Every change along the side: doors, and windows with slim posts between them.
  const cuts: number[] = [front];
  const kinds: ('steel' | 'glass' | 'door')[] = [];
  const to = (z: number, kind: 'steel' | 'glass' | 'door') => {
    if (z <= cuts.at(-1)! + 0.01) return;
    cuts.push(z);
    kinds.push(kind);
  };
  const windows = (a: number, b: number) => {
    const n = Math.max(1, Math.round((b - a) / 1.55));
    const step = (b - a) / n;
    for (let i = 0; i < n; i += 1) {
      to(a + step * i + 0.14, 'steel');
      to(a + step * (i + 1) - 0.06, 'glass');
    }
    to(b, 'steel');
  };
  let from = front;
  for (const d of doors) {
    if (d - 0.82 > from + 0.5) windows(from, d - 0.82);
    else to(d - 0.82, 'steel');
    to(d - 0.7, 'steel');
    to(d + 0.7, 'door');
    to(d + 0.82, 'steel');
    from = d + 0.82;
  }
  if (L - 0.12 - from > 1) windows(from, L - 0.12);
  else to(L - 0.12, 'steel');
  const rings = cuts.map((z) => ring(z, outline(W)));
  const paint = (k: number, kind: 'steel' | 'glass' | 'door' | 'nose' | 'end') => {
    const side = k < 9 ? k : 17 - k;
    s.ink('#c6ccd0').shine(0.3);
    if (side === 0) s.ink('#54595d').shine(0.3);
    if (side === 2) s.ink(LINE).shine(0.6);
    if (side === 4 && kind === 'glass') s.ink('#0e1417', 1).shine(1);
    if (side >= 7) s.ink('#aeb5b9').shine(0.3);
    if (kind === 'nose' && (side === 3 || side === 4)) s.ink('#0c1013').shine(1);
    if (kind === 'nose' && side === 5) s.ink(LINE).shine(0.6);
  };
  s.skin(rings, (i, k) => paint(k, kinds[i]!), 32);
  const end = ring(L, outline(W - 0.06, 0.05));
  s.skin([rings.at(-1)!, end], (_, k) => paint(k, 'end'), 32);
  cap(s, end, false, () => void s.ink('#3c4145').shine(0.3));
  s.ink('#1d1f21').shine(0);
  s.box(0, 0.9, L + 0.14, 1.5, 2.25, 0.3);
  if (!cabin) {
    const face = ring(-L, outline(W - 0.06, 0.05));
    s.skin([face, rings[0]!], (_, k) => paint(k, 'end'), 32);
    cap(s, face, true, () => void s.ink('#3c4145').shine(0.3));
    s.ink('#1d1f21')
      .shine(0)
      .box(0, 0.9, -L - 0.14, 1.5, 2.25, 0.3);
  } else {
    // The nose leans back above the lamps, and rounds off at the corners.
    const lean = (tip: number, slope: number) => (y: number) =>
      tip + Math.max(0, y - 1.7) ** 1.25 * slope;
    const tip = ring(lean(-L, 0.55), outline(W - 0.3, 0.16));
    const nose = [
      tip,
      ring(lean(-L + 0.2, 0.55), outline(W - 0.1, 0.1)),
      ring(lean(-L + 0.75, 0.42), outline(W - 0.01, 0.02)),
      rings[0]!,
    ];
    s.skin(nose, (i, k) => paint(k, i < 2 ? 'nose' : 'steel'), 44);
    cap(s, tip, true, (k) => {
      s.ink('#c6ccd0').shine(0.3);
      if (k === 0) s.ink('#2b2e31').shine(0.1);
      else if (k === 2) s.ink(LINE).shine(0.6);
      else if (k === 3 || k === 4) s.ink('#0b1013', 0.12).shine(1);
      else if (k === 5) s.ink('#0c1013').shine(0.6);
      else if (k > 5) s.ink('#aeb5b9');
    });
    both((k) => {
      s.ink(LAMP, 1).shine(0.6);
      plate(s, k * 0.82, -L - 0.012, 0.4, 1.4, 1.56);
      s.ink(TAIL, 0.25);
      plate(s, k * 0.47, -L - 0.012, 0.16, 1.4, 1.5);
      s.ink('#0b0c0d').shine(0);
      plate(s, k * 0.3, -L - 0.01 + 0.02, 0.025, 1.84, 2.5, 0.4);
    });
    // Where the train is going, in lights over the windscreen.
    const y = 3.0;
    const z = lean(-L, 0.55)(y) - 0.02;
    s.ink('#ffab2e', 1).shine(0);
    for (let i = 0; i < 13; i += 1)
      if (i !== 4 && i !== 9)
        plate(s, 0.6 - i * 0.1, z, 0.055, y - 0.1, y + 0.02 + ((i * 7) % 3) * 0.02, 0.07);
    s.ink('#23262a')
      .shine(0.2)
      .box(0, 0.42, -L + 0.35, 0.34, 0.3, 0.9);
  }
  both((k) => {
    for (const z of doors) {
      // Door leaves with tall windows, and a dark line where they meet.
      const x = k * (W + 0.012);
      s.ink('#b4bcc1').shine(0.3);
      patch(s, x, z - 0.7, z + 0.7, 1.02, 3.0);
      s.ink(LINE).shine(0.6);
      patch(s, x * 1.002, z - 0.7, z + 0.7, 1.34, 1.72);
      s.ink('#0e1417', 1).shine(1);
      patch(s, x * 1.004, z - 0.6, z - 0.09, 1.86, 2.86);
      patch(s, x * 1.004, z + 0.09, z + 0.6, 1.86, 2.86);
      s.ink('#16181a').shine(0);
      patch(s, x * 1.006, z - 0.012, z + 0.012, 1.02, 3);
      patch(s, x * 1.003, z - 0.73, z - 0.7, 1.0, 3.03);
      patch(s, x * 1.003, z + 0.7, z + 0.73, 1.0, 3.03);
      s.ink('#ffcf6a', 0.6);
      patch(s, x, z - 0.14, z + 0.14, 3.06, 3.11);
    }
  });
  // Bogies, equipment boxes below and air conditioning above.
  s.ink('#2a2d30').shine(0.1);
  for (const z of [-6.7, 6.7]) {
    s.box(0, 0.3, z, 2.2, 0.36, 3.1);
    both((k) => {
      for (const d of [-1.05, 1.05]) wheel(s, k * 0.86, z + d, 0.4, 0.14, '#6b7175', 9);
    });
  }
  s.ink('#3a3e42').shine(0.1);
  for (const [z, l] of [
    [-3.1, 2.4],
    [0.2, 2.8],
    [3.3, 2],
  ] as const)
    s.box(0, 0.36, z, 2.3, 0.52, l, true);
  s.ink('#9aa2a7').shine(0.3);
  for (const z of [-5, 5]) {
    s.taper(0, 3.68, z, 1.7, 0.2, 3.1, 1.5, 2.9);
    s.ink('#4b5156').shine(0.1);
    for (const d of [-0.8, 0.8]) s.cylinder(0, 3.87, z + d, 0.42, 0.03, 14);
    s.ink('#9aa2a7').shine(0.3);
  }
  return s.geometry();
}
