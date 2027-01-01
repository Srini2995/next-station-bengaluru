import { LINE, Solid } from './solid';

/** Plain shapes for vehicles that are too far away to show any detail. All point along -z and stand on y = 0. */

/** One metro coach: 21.3 m long, 2.9 m wide, 3.7 m high. Steel sides with a band in the colour of the line. */
export function farCoach(cab: boolean) {
  const s = new Solid().shine(0.3);
  const [l, w] = [10.65, 1.45];
  s.ink('#3a3d40').box(0, 0.35, 0, 2.3, 0.7, 19);
  s.ink('#26282b').box(0, 0, -6.6, 2.1, 0.5, 3).box(0, 0, 6.6, 2.1, 0.5, 3);
  const front = cab ? -l + 1.7 : -l;
  // body: lower side, window band, upper side and a curved roof
  const ring: readonly (readonly [number, number, string, number])[] = [
    [w - 0.06, 0.95, '#c9cfd3', 0],
    [w, 1.3, LINE, 0.1],
    [w, 1.72, '#c9cfd3', 0],
    [w, 2.0, '#1b2226', 0.95],
    [w, 2.95, '#c9cfd3', 0],
    [w - 0.05, 3.25, '#d5dadd', 0],
    [w - 0.45, 3.58, '#c3c9cd', 0],
    [0, 3.72, '#c3c9cd', 0],
  ];
  for (let i = 0; i + 1 < ring.length; i += 1) {
    const [x0, y0, colour, glow] = ring[i]!;
    const [x1, y1] = ring[i + 1]!;
    s.ink(colour, glow);
    s.quad([x0, y0, l], [x0, y0, front], [x1, y1, front], [x1, y1, l]);
    s.quad([-x0, y0, front], [-x0, y0, l], [-x1, y1, l], [-x1, y1, front]);
  }
  // four doors a side
  for (const z of [-7.4, -2.5, 2.5, 7.4]) {
    for (const k of [-1, 1]) {
      const x = k * (w + 0.015);
      const d = (a: number, b: number, y0: number, y1: number) =>
        k > 0
          ? s.quad([x, y0, b], [x, y0, a], [x, y1, a], [x, y1, b])
          : s.quad([x, y0, a], [x, y0, b], [x, y1, b], [x, y1, a]);
      s.ink('#aeb6ba');
      d(z - 0.72, z + 0.72, 1.0, 3.0);
      s.ink('#1b2226', 0.95);
      d(z - 0.58, z - 0.08, 1.95, 2.85);
      d(z + 0.08, z + 0.58, 1.95, 2.85);
    }
  }
  const end = (z: number, back: boolean) => {
    const e = (x: number, y: number): readonly [number, number, number] => [back ? x : -x, y, z];
    s.ink('#4a4f53')
      .quad(e(-w, 0.95), e(w, 0.95), e(w, 3.25), e(-w, 3.25))
      .quad(e(-w, 3.25), e(w, 3.25), e(w - 0.45, 3.58), e(-w + 0.45, 3.58));
  };
  end(l, true);
  if (!cab) {
    end(front, false);
    s.ink('#2b2e31').box(0, 1, -l - 0.25, 1.7, 2.1, 0.5);
  } else {
    // The sloping nose: a dark windscreen in a coloured mask.
    const tip = -l;
    s.ink('#c9cfd3').quad(
      [w - 0.06, 0.95, front],
      [w - 0.35, 0.95, tip],
      [w - 0.4, 1.9, tip],
      [w, 2.0, front],
    );
    s.quad(
      [-w + 0.35, 0.95, tip],
      [-w + 0.06, 0.95, front],
      [-w, 2.0, front],
      [-w + 0.4, 1.9, tip],
    );
    s.ink(LINE, 0.1).quad(
      [-w + 0.35, 0.95, tip],
      [-w + 0.4, 1.9, tip],
      [w - 0.4, 1.9, tip],
      [w - 0.35, 0.95, tip],
    );
    s.ink('#10161a', 0.06).quad(
      [-w + 0.4, 1.9, tip],
      [-w + 0.3, 3.3, front - 0.1],
      [w - 0.3, 3.3, front - 0.1],
      [w - 0.4, 1.9, tip],
    );
    s.ink('#1b2226', 0.1)
      .tri([w - 0.4, 1.9, tip], [w - 0.3, 3.3, front - 0.1], [w, 2.0, front])
      .tri([-w + 0.4, 1.9, tip], [-w, 2.0, front], [-w + 0.3, 3.3, front - 0.1]);
    s.ink('#c3c9cd')
      .tri([w - 0.3, 3.3, front - 0.1], [w - 0.05, 3.25, front], [w, 2, front])
      .tri([-w + 0.3, 3.3, front - 0.1], [-w, 2, front], [-w + 0.05, 3.25, front]);
    s.quad(
      [-w + 0.3, 3.3, front - 0.1],
      [-w + 0.45, 3.58, front],
      [w - 0.45, 3.58, front],
      [w - 0.3, 3.3, front - 0.1],
    );
    s.tri([-w + 0.45, 3.58, front], [0, 3.72, front], [w - 0.45, 3.58, front]);
    s.ink('#fff6df', 1);
    for (const x of [-0.72, 0.72])
      s.quad(
        [x - 0.2, 1.3, tip - 0.02],
        [x - 0.2, 1.52, tip - 0.02],
        [x + 0.2, 1.52, tip - 0.02],
        [x + 0.2, 1.3, tip - 0.02],
      );
  }
  return s.geometry();
}

function wheels(s: Solid, r: number, x: number, zs: readonly number[]) {
  s.ink('#17181a');
  for (const z of zs) for (const k of [-1, 1]) s.box(k * x, 0, z, 0.28, r * 2, r * 1.9);
}

/** A BMTC bus: 12 m, in the colour of its service. */
export function farBus() {
  const s = new Solid().shine(0.55);
  wheels(s, 0.5, 1.12, [-3.6, 3.1]);
  s.ink(LINE).box(0, 0.35, 0, 2.5, 1.05, 11.6);
  s.ink('#172023', 0.8).box(0, 1.4, 0, 2.46, 1.05, 11.5);
  s.ink('#f1efe8').box(0, 2.45, 0, 2.5, 0.6, 11.6);
  s.ink('#e8e6de').box(0, 3.05, 0.5, 1.7, 0.2, 5);
  s.ink('#ffb02e', 1).quad(
    [0.95, 2.52, -5.83],
    [-0.95, 2.52, -5.83],
    [-0.95, 2.95, -5.83],
    [0.95, 2.95, -5.83],
  );
  s.ink('#fff3d6', 1);
  for (const x of [-0.9, 0.9])
    s.quad(
      [x + 0.18, 0.62, -5.83],
      [x - 0.18, 0.62, -5.83],
      [x - 0.18, 0.86, -5.83],
      [x + 0.18, 0.86, -5.83],
    );
  s.ink('#c8281e', 1);
  for (const x of [-1, 1])
    s.quad(
      [x - 0.14, 0.8, 5.83],
      [x + 0.14, 0.8, 5.83],
      [x + 0.14, 1.1, 5.83],
      [x - 0.14, 1.1, 5.83],
    );
  for (const z of [-4.9, 0.4]) s.ink('#2b3336', 0.5).box(-1.24, 0.45, z, 0.06, 1.95, 1.05);
  return s.geometry();
}

export function farCar() {
  const s = new Solid().shine(0.6);
  wheels(s, 0.31, 0.74, [-1.25, 1.25]);
  s.ink(LINE).taper(0, 0.28, 0, 1.7, 0.56, 4, 1.66, 3.9);
  s.ink('#182024', 0.12).taper(0, 0.84, 0.18, 1.56, 0.52, 2.5, 1.24, 1.55, false);
  s.ink(LINE).box(0, 1.34, 0.18, 1.26, 0.06, 1.6);
  s.ink('#fff3d6', 1);
  for (const x of [-0.6, 0.6])
    s.quad(
      [x + 0.2, 0.52, -2.02],
      [x - 0.2, 0.52, -2.02],
      [x - 0.2, 0.68, -2],
      [x + 0.2, 0.68, -2],
    );
  s.ink('#d22a1e', 1);
  for (const x of [-0.62, 0.62])
    s.quad(
      [x - 0.16, 0.55, 2.02],
      [x + 0.16, 0.55, 2.02],
      [x + 0.16, 0.72, 2],
      [x - 0.16, 0.72, 2],
    );
  return s.geometry();
}

/** The city's auto: green below, yellow hood, three wheels, open sides. */
export function farAuto() {
  const s = new Solid().shine(0.5);
  s.ink('#17181a')
    .box(0, 0, -1.02, 0.18, 0.46, 0.46)
    .box(-0.56, 0, 0.85, 0.2, 0.46, 0.46)
    .box(0.56, 0, 0.85, 0.2, 0.46, 0.46);
  const green = '#15803f';
  const yellow = '#f2b705';
  s.ink(green).taper(0, 0.28, 0.12, 1.28, 0.62, 2.1, 1.22, 2.05);
  s.taper(0, 0.3, -1.05, 0.9, 0.75, 0.5, 0.72, 0.34);
  s.ink('#20282a', 0.1).quad(
    [0.5, 1.0, -1.05],
    [-0.5, 1.0, -1.05],
    [-0.48, 1.62, -0.78],
    [0.48, 1.62, -0.78],
  );
  s.ink('#101314').box(0, 0.9, 0.66, 1.1, 0.5, 0.2).box(0, 0.86, 0.1, 1.1, 0.14, 0.9);
  s.ink(yellow);
  s.quad([-0.62, 1.62, 1.16], [0.62, 1.62, 1.16], [0.5, 1.78, 0.9], [-0.5, 1.78, 0.9]);
  s.quad([-0.5, 1.78, 0.9], [0.5, 1.78, 0.9], [0.46, 1.74, -0.82], [-0.46, 1.74, -0.82]);
  s.quad([0.62, 1.62, 1.16], [0.56, 1.6, -0.86], [0.46, 1.74, -0.82], [0.5, 1.78, 0.9]).quad(
    [-0.56, 1.6, -0.86],
    [-0.62, 1.62, 1.16],
    [-0.5, 1.78, 0.9],
    [-0.46, 1.74, -0.82],
  );
  s.quad([-0.63, 0.9, 1.17], [0.63, 0.9, 1.17], [0.62, 1.62, 1.16], [-0.62, 1.62, 1.16]);
  s.quad([0.64, 0.9, 1.17], [0.63, 0.9, 0.66], [0.6, 1.62, 0.66], [0.62, 1.62, 1.16]).quad(
    [-0.63, 0.9, 0.66],
    [-0.64, 0.9, 1.17],
    [-0.62, 1.62, 1.16],
    [-0.6, 1.62, 0.66],
  );
  s.ink('#fff3d6', 1).quad(
    [0.14, 0.72, -1.31],
    [-0.14, 0.72, -1.31],
    [-0.14, 0.96, -1.28],
    [0.14, 0.96, -1.28],
  );
  s.ink('#d22a1e', 1);
  for (const x of [-0.46, 0.46])
    s.quad(
      [x - 0.1, 0.5, 1.19],
      [x + 0.1, 0.5, 1.19],
      [x + 0.1, 0.66, 1.19],
      [x - 0.1, 0.66, 1.19],
    );
  return s.geometry();
}

export function farScooter() {
  const s = new Solid().shine(0.4);
  s.ink('#17181a').box(0, 0, -0.6, 0.1, 0.5, 0.5).box(0, 0, 0.6, 0.1, 0.5, 0.5);
  s.ink(LINE).box(0, 0.35, 0.1, 0.3, 0.4, 1).box(0, 0.4, -0.55, 0.3, 0.6, 0.12);
  s.ink('#3b3f45').box(0, 0.75, 0.15, 0.42, 0.62, 0.3);
  s.ink('#22262b').box(0, 1.37, 0.12, 0.26, 0.28, 0.28);
  s.ink('#fff3d6', 1).quad(
    [0.08, 0.85, -0.62],
    [-0.08, 0.85, -0.62],
    [-0.08, 0.97, -0.62],
    [0.08, 0.97, -0.62],
  );
  return s.geometry();
}
