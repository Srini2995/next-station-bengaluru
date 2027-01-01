import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Matrix4,
  ShaderMaterial,
  Vector3,
  type IUniform,
} from 'three';
import { env, LIGHT } from './env';

/** This colour is swapped for the colour of each copy, such as the line colour on a train. */
export const LINE = '#ff00ff';

type V3 = readonly [number, number, number];

/** A small modelling kit: puts simple shapes together into one mesh with flat colours. */
export class Solid {
  private readonly p: number[] = [];
  private readonly n: number[] = [];
  private readonly c: number[] = [];
  private readonly stack: Matrix4[] = [new Matrix4()];
  private rgb: [number, number, number] = [200, 200, 200];
  private glow = 0;
  private gloss = 0;
  private readonly g: number[] = [];
  private readonly w: number[] = [];
  private axle: readonly [number, number] = [0, 0];
  private readonly tint = new Color();

  /** Sets the colour of what follows. Glow is how bright it is at night, from 0 to 1. */
  ink(color: string, glow = 0) {
    if (color === LINE) this.rgb = [255, 0, 255];
    else {
      // Kept as the eye sees them, and turned into light in the shader.
      const hex = this.tint.set(color).getHex();
      this.rgb = [hex >> 16, (hex >> 8) & 255, hex & 255];
    }
    this.glow = Math.round(glow * 255);
    return this;
  }

  /** How shiny what follows is: 0 is cloth or stone, 0.3 brushed steel, 0.6 car paint, 1 glass. */
  shine(k: number) {
    this.gloss = Math.round(k * 255);
    return this;
  }

  /** What follows turns with a wheel of radius `r`, whose middle is at `z`. Radius 0 ends it. */
  wheel(z: number, r: number) {
    this.axle = [z, r];
    return this;
  }

  /** Moves, turns (degrees, clockwise seen from above is negative) and scales everything drawn inside. */
  at(x: number, y: number, z: number, turn: number, draw: () => void, scale: number | V3 = 1) {
    const s = typeof scale === 'number' ? ([scale, scale, scale] as const) : scale;
    const m = new Matrix4()
      .makeTranslation(x, y, z)
      .multiply(new Matrix4().makeRotationY((turn * Math.PI) / 180))
      .multiply(new Matrix4().makeScale(...s));
    this.stack.push(this.stack.at(-1)!.clone().multiply(m));
    draw();
    this.stack.pop();
    return this;
  }

  private readonly v = new Vector3();
  private vertex(q: V3) {
    this.v.set(...q).applyMatrix4(this.stack.at(-1)!);
    this.p.push(this.v.x, this.v.y, this.v.z);
    this.c.push(...this.rgb, this.glow);
    this.g.push(this.gloss);
    this.w.push(...this.axle);
  }

  tri(a: V3, b: V3, c: V3, smooth?: readonly [V3, V3, V3]) {
    const m = this.stack.at(-1)!;
    const start = this.p.length;
    for (const q of [a, b, c]) this.vertex(q);
    if (smooth) {
      for (const q of smooth) {
        this.v.set(...q).transformDirection(m);
        this.n.push(this.v.x, this.v.y, this.v.z);
      }
      return this;
    }
    const P = this.p;
    const [ux, uy, uz] = [
      P[start + 3]! - P[start]!,
      P[start + 4]! - P[start + 1]!,
      P[start + 5]! - P[start + 2]!,
    ];
    const [wx, wy, wz] = [
      P[start + 6]! - P[start]!,
      P[start + 7]! - P[start + 1]!,
      P[start + 8]! - P[start + 2]!,
    ];
    this.v.set(uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx).normalize();
    for (let i = 0; i < 3; i += 1) this.n.push(this.v.x, this.v.y, this.v.z);
    return this;
  }

  /** Corners anticlockwise, seen from outside. */
  quad(a: V3, b: V3, c: V3, d: V3) {
    return this.tri(a, b, c).tri(a, c, d);
  }

  /** A box that stands on y. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, bottom = false) {
    const [l, r, b, f, t] = [x - w / 2, x + w / 2, z - d / 2, z + d / 2, y + h];
    this.quad([l, y, f], [r, y, f], [r, t, f], [l, t, f]);
    this.quad([r, y, b], [l, y, b], [l, t, b], [r, t, b]);
    this.quad([r, y, f], [r, y, b], [r, t, b], [r, t, f]);
    this.quad([l, y, b], [l, y, f], [l, t, f], [l, t, b]);
    this.quad([l, t, f], [r, t, f], [r, t, b], [l, t, b]);
    if (bottom) this.quad([l, y, b], [r, y, b], [r, y, f], [l, y, f]);
    return this;
  }

  /** A box whose top is smaller than its base. */
  taper(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    tw: number,
    td: number,
    cap = true,
  ) {
    const [a, b, c, e] = [w / 2, d / 2, tw / 2, td / 2];
    const t = y + h;
    this.quad([x - a, y, z + b], [x + a, y, z + b], [x + c, t, z + e], [x - c, t, z + e]);
    this.quad([x + a, y, z - b], [x - a, y, z - b], [x - c, t, z - e], [x + c, t, z - e]);
    this.quad([x + a, y, z + b], [x + a, y, z - b], [x + c, t, z - e], [x + c, t, z + e]);
    this.quad([x - a, y, z - b], [x - a, y, z + b], [x - c, t, z + e], [x - c, t, z - e]);
    if (cap) this.quad([x - c, t, z + e], [x + c, t, z + e], [x + c, t, z - e], [x - c, t, z - e]);
    return this;
  }

  /** A pitched roof. The ridge runs along x. */
  gable(x: number, y: number, z: number, w: number, h: number, d: number, hip = 0) {
    const [l, r, b, f, t] = [x - w / 2, x + w / 2, z - d / 2, z + d / 2, y + h];
    this.quad([l, y, f], [r, y, f], [r - hip, t, z], [l + hip, t, z]);
    this.quad([r, y, b], [l, y, b], [l + hip, t, z], [r - hip, t, z]);
    this.tri([r, y, f], [r, y, b], [r - hip, t, z]);
    return this.tri([l, y, b], [l, y, f], [l + hip, t, z]);
  }

  /** Spins an outline of [radius, height] points around the upright axis. Smooth by default. */
  lathe(
    x: number,
    y: number,
    z: number,
    outline: readonly (readonly [number, number])[],
    sides = 16,
    smooth = true,
    from = 0,
    sweep = 360,
  ) {
    for (let i = 0; i < sides; i += 1) {
      const a = ((from + (sweep * i) / sides) * Math.PI) / 180;
      const b = ((from + (sweep * (i + 1)) / sides) * Math.PI) / 180;
      const [ca, sa, cb, sb] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)];
      for (let k = 0; k + 1 < outline.length; k += 1) {
        const [r0, h0] = outline[k]!;
        const [r1, h1] = outline[k + 1]!;
        const A: V3 = [x + ca * r0, y + h0, z - sa * r0];
        const B: V3 = [x + cb * r0, y + h0, z - sb * r0];
        const C: V3 = [x + cb * r1, y + h1, z - sb * r1];
        const D: V3 = [x + ca * r1, y + h1, z - sa * r1];
        const l = Math.hypot(h1 - h0, r0 - r1) || 1;
        const [nr, nh] = [(h1 - h0) / l, (r0 - r1) / l];
        const na: V3 = smooth ? [ca * nr, nh, -sa * nr] : [0, 0, 0];
        const nb: V3 = [cb * nr, nh, -sb * nr];
        if (r0 > 1e-4) {
          if (smooth) this.tri(A, B, C, [na, nb, nb]);
          else this.tri(A, B, C);
        }
        if (r1 > 1e-4) {
          if (smooth) this.tri(A, C, D, [na, nb, na]);
          else this.tri(A, C, D);
        } else if (r0 <= 1e-4) continue;
      }
    }
    return this;
  }

  cylinder(x: number, y: number, z: number, r: number, h: number, sides = 12, top = r) {
    return this.lathe(
      x,
      y,
      z,
      [
        [r, 0],
        [top, h],
      ],
      sides,
    ).lathe(
      x,
      y + h,
      z,
      [
        [top, 0],
        [0, 0],
      ],
      sides,
      false,
    );
  }

  /** Part of a ball. Height 1 is half a ball, more makes it an onion. */
  dome(x: number, y: number, z: number, r: number, h = r, sides = 18, rings = 7) {
    const outline = Array.from({ length: rings + 1 }, (_, i) => {
      const t = ((i / rings) * Math.PI) / 2;
      return [r * Math.cos(t), h * Math.sin(t)] as const;
    });
    return this.lathe(x, y, z, outline, sides);
  }

  onion(x: number, y: number, z: number, r: number, h: number, sides = 14) {
    const shape = [
      [0.82, 0],
      [1, 0.14],
      [1.04, 0.3],
      [0.94, 0.48],
      [0.7, 0.64],
      [0.38, 0.78],
      [0.14, 0.9],
      [0.03, 1],
    ] as const;
    return this.lathe(
      x,
      y,
      z,
      shape.map(([a, b]) => [a * r, b * h] as const),
      sides,
    );
  }

  /** Repeats a drawing along a line, `count` times, ends included. */
  row(count: number, from: V3, to: V3, draw: (x: number, y: number, z: number, i: number) => void) {
    for (let i = 0; i < count; i += 1) {
      const t = count === 1 ? 0.5 : i / (count - 1);
      draw(
        from[0] + (to[0] - from[0]) * t,
        from[1] + (to[1] - from[1]) * t,
        from[2] + (to[2] - from[2]) * t,
        i,
      );
    }
    return this;
  }

  /** Flat panes on the front (+z), back, or a side of a box: windows, doors, arches. */
  panes(
    face: 'front' | 'back' | 'left' | 'right',
    offset: number,
    from: number,
    to: number,
    count: number,
    y: number,
    w: number,
    h: number,
    arch = false,
  ) {
    for (let i = 0; i < count; i += 1) {
      const u = count === 1 ? (from + to) / 2 : from + ((to - from) * i) / (count - 1);
      const put = (a: number, b: number): V3 =>
        face === 'front'
          ? [u + a, b, offset]
          : face === 'back'
            ? [u - a, b, offset]
            : face === 'right'
              ? [offset, b, u - a]
              : [offset, b, u + a];
      this.quad(put(-w / 2, y), put(w / 2, y), put(w / 2, y + h), put(-w / 2, y + h));
      if (arch) {
        const steps = 6;
        for (let k = 0; k < steps; k += 1) {
          const [a, b] = [(Math.PI * k) / steps, (Math.PI * (k + 1)) / steps];
          this.tri(
            put(0, y + h),
            put((Math.cos(a) * w) / 2, y + h + (Math.sin(a) * w) / 2),
            put((Math.cos(b) * w) / 2, y + h + (Math.sin(b) * w) / 2),
          );
        }
      }
    }
    return this;
  }

  /**
   * A skin over a row of rings, for car bodies and coaches. Edges sharper than `crease` degrees stay sharp,
   * everything else looks rounded. `ink` sets the colour of each patch, or returns false to leave a hole.
   */
  skin(
    rings: readonly (readonly V3[])[],
    ink: (span: number, side: number) => boolean | void,
    crease = 38,
  ) {
    const [n, m] = [rings.length - 1, rings[0]!.length - 1];
    const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    const middle = rings.map((r) => {
      const c = [0, 0, 0];
      for (const q of r) for (let i = 0; i < 3; i += 1) c[i]! += q[i]! / r.length;
      return c as unknown as V3;
    });
    const face: V3[][] = [];
    const flip: boolean[][] = [];
    for (let i = 0; i < n; i += 1) {
      face.push([]);
      flip.push([]);
      for (let k = 0; k < m; k += 1) {
        const [a, b, c, d] = [
          rings[i]![k]!,
          rings[i]![k + 1]!,
          rings[i + 1]![k + 1]!,
          rings[i + 1]![k]!,
        ];
        const [u, v] = [sub(c, a), sub(d, b)];
        const q: V3 = [
          u[1] * v[2] - u[2] * v[1],
          u[2] * v[0] - u[0] * v[2],
          u[0] * v[1] - u[1] * v[0],
        ];
        const l = Math.hypot(...q) || 1;
        const o = [0, 1, 2].map(
          (j) => (a[j]! + b[j]! + c[j]! + d[j]!) / 4 - (middle[i]![j]! + middle[i + 1]![j]!) / 2,
        );
        // Always outwards, whichever way the rings run.
        const turn = q[0] * o[0]! + q[1] * o[1]! + q[2] * o[2]! < 0;
        const t = (turn ? -1 : 1) / l;
        face[i]!.push([q[0] * t, q[1] * t, q[2] * t]);
        flip[i]!.push(turn);
      }
    }
    const sharp = Math.cos((crease * Math.PI) / 180);
    const normal = (i: number, k: number, own: V3): V3 => {
      const sum = [0, 0, 0];
      for (const a of [i - 1, i])
        for (const b of [k - 1, k]) {
          const f = face[a]?.[b];
          if (f && f[0] * own[0] + f[1] * own[1] + f[2] * own[2] > sharp)
            for (let j = 0; j < 3; j += 1) sum[j]! += f[j]!;
        }
      return sum as unknown as V3;
    };
    for (let i = 0; i < n; i += 1)
      for (let k = 0; k < m; k += 1) {
        if (ink(i, k) === false) continue;
        const own = face[i]![k]!;
        const corner = (a: number, b: number) => [rings[a]![b]!, normal(a, b, own)] as const;
        const c = [corner(i, k), corner(i, k + 1), corner(i + 1, k + 1), corner(i + 1, k)];
        if (flip[i]![k]) c.reverse();
        this.tri(c[0]![0], c[1]![0], c[2]![0], [c[0]![1], c[1]![1], c[2]![1]]);
        this.tri(c[0]![0], c[2]![0], c[3]![0], [c[0]![1], c[2]![1], c[3]![1]]);
      }
    return this;
  }

  geometry() {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.p), 3));
    const n = new Int8Array(this.n.length);
    for (let i = 0; i < n.length; i += 1) n[i] = Math.round(this.n[i]! * 127);
    g.setAttribute('normal', new BufferAttribute(n, 3, true));
    g.setAttribute('aInk', new BufferAttribute(new Uint8Array(this.c), 4, true));
    if (this.w.some((k) => k !== 0))
      g.setAttribute('aWheel', new BufferAttribute(new Float32Array(this.w), 2));
    if (this.g.some((k) => k > 0))
      g.setAttribute('aGloss', new BufferAttribute(new Uint8Array(this.g), 1, true));
    g.computeBoundingSphere();
    return g;
  }
}

const place = /* glsl */ `
  #ifdef USE_INSTANCING
    mat4 M = modelMatrix * instanceMatrix;
  #else
    mat4 M = modelMatrix;
  #endif`;

/** The material for everything made with Solid. */
export function solidMaterial(extra: Record<string, IUniform> = {}, opens = false) {
  return new ShaderMaterial({
    uniforms: { ...env, ...extra },
    defines: opens ? { OPENS: '' } : {},
    vertexShader: /* glsl */ `
      attribute vec4 aInk;
      varying vec3 vW, vN; varying vec4 vInk; varying float vY;
      void main() {
        ${place}
        vec4 w = M * vec4(position, 1.);
        vW = w.xyz; vN = normalize(mat3(M) * normal); vInk = aInk; vY = position.y;
        #ifdef USE_INSTANCING_COLOR
          if (aInk.r > .99 && aInk.g < .01 && aInk.b > .99) vInk.rgb = instanceColor;
        #endif
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      ${LIGHT}
      varying vec3 vW, vN; varying vec4 vInk; varying float vY;
      #ifdef OPENS
        uniform vec3 uEye; uniform vec4 uMark; uniform vec2 uOpen; uniform float uClear;
        // Station roofs over the ride, and decks between the camera and the ride, are left out.
        float opening() {
          float a = smoothstep(210., 150., distance(vW.xz, uMark.xz)) * smoothstep(uOpen.x, uOpen.x + .5, vW.y);
          vec3 d = uMark.xyz - uEye; float len = max(length(d), 1.); d /= len;
          float along = dot(vW - uEye, d), off = length(vW - uEye - d * along);
          float b = uOpen.y > 0. ? smoothstep(uOpen.y, uOpen.y * .75, off) * smoothstep(len - 3., len - 6., along) : 0.;
          return max(a, b) * uClear;
        }
      #endif
      void main() {
        #ifdef OPENS
          if (uClear > .01 && opening() > hash2(gl_FragCoord.xy) * .98 + .01) discard;
        #endif
        vec3 c = pow(vInk.rgb, vec3(2.2));
        float far = distance(vW, cameraPosition);
        // A little grain up close, so flat colours don't look like plastic.
        float g = noise2(vW.xz * 1.7 + vW.y * 2.3) * .5 + noise2(vec2(vW.x + vW.z, vW.y) * 5.1) * .5;
        c *= 1. + (g - .5) * .14 * smoothstep(500., 60., far);
        vec3 n = normalize(vN);
        vec3 o = lit(c, n, vW, mix(.62, 1., smoothstep(0., 7., vY)));
        float on = smoothstep(.25, .7, uNight);
        o = mix(o, c * 1.9 + vec3(.06, .035, .01), vInk.a * on);
        // Landmarks are lit from below at night.
        o += c * vec3(1., .74, .44) * on * (1. - vInk.a) * (.16 + .5 * exp(-max(vY, 0.) * .05)) * (1. - abs(n.y) * .72);
        gl_FragColor = vec4(air(o, vW), 1.);
      }`,
  });
}

/**
 * Paint, steel and glass: everything that drives. They mirror the sky, the sun and a hint of the street,
 * and their windows are lit from inside at night.
 */
export function paintMaterial(roll: IUniform<number> = { value: 0 }) {
  return new ShaderMaterial({
    uniforms: { ...env, uRoll: roll },
    vertexShader: /* glsl */ `
      uniform float uRoll;
      attribute vec4 aInk; attribute float aGloss; attribute vec2 aWheel;
      varying vec3 vW, vN, vL; varying vec4 vInk; varying float vY; flat varying float vGloss;
      void main() {
        ${place}
        vec3 p = position, q = normal;
        if (aWheel.y > 0.) {
          float a = uRoll / aWheel.y, c = cos(a), s = sin(a);
          mat2 t = mat2(c, -s, s, c);
          p.yz = t * (p.yz - aWheel.yx) + aWheel.yx; q.yz = t * q.yz;
        }
        vec4 w = M * vec4(p, 1.);
        vW = w.xyz; vN = normalize(mat3(M) * q); vInk = aInk; vY = position.y; vGloss = aGloss; vL = position;
        #ifdef USE_INSTANCING_COLOR
          if (aInk.r > .99 && aInk.g < .01 && aInk.b > .99) vInk.rgb = instanceColor;
        #endif
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      ${LIGHT}
      uniform float uDeep;
      varying vec3 vW, vN, vL; varying vec4 vInk; varying float vY; flat varying float vGloss;
      // Behind a lit window: lamps along the ceiling, and people sitting and standing.
      vec3 inside(float sill) {
        float up = clamp((vY - sill) / 1.05, 0., 1.);
        vec3 c = vec3(1., .93, .80) * mix(.30, .86, smoothstep(0., 1., up));
        c += vec3(1., .97, .9) * .5 * smoothstep(.80, .9, up) * smoothstep(1., .94, up);
        float a = vL.z / .56 + step(0., vL.x) * 37.;
        float id = floor(a), here = hash1(id * 1.37 + floor(vW.x / 60.) * 7.);
        float x = (fract(a) - .5) * .56 + (hash1(id + 5.) - .5) * .12;
        float tall = sill + .34 + hash1(id + 9.) * .34;
        float head = smoothstep(.125, .10, length(vec2(x, (vY - tall) * .86)));
        float body = smoothstep(.235, .20, abs(x)) * smoothstep(tall - .12, tall - .17, vY);
        vec3 cloth = .30 * vec3(hash1(id + 1.), hash1(id + 2.), hash1(id + 3.)) + .04;
        float who = step(here, .62);
        c = mix(c, cloth, body * who * .9);
        return mix(c, vec3(.13, .075, .045), head * who * .95);
      }
      vec3 around_(vec3 r) {
        // Sky above, road below, and the dark uneven edge of houses and trees in between.
        float edge = .05 + .13 * noise2(vec2(atan(r.x, r.z) * 4. + vW.x * .02, vW.z * .02));
        vec3 sky = mix(uHaze * .92, uZenith, smoothstep(.02, .75, r.y));
        vec3 low = mix(uBounce * .42, (uBounce + uSky) * .40, smoothstep(-.02, .06, r.y));
        return mix(mix(low, sky, smoothstep(edge - .03, edge + .03, r.y)), vec3(.055, .05, .045) + vec3(.5, .46, .38) * smoothstep(.35, .9, r.y) * step(.5, fract(vW.z * .1 + vW.x * .1)), uDeep);
      }
      void main() {
        vec3 c = pow(vInk.rgb, vec3(2.2));
        vec3 n = normalize(vN), v = normalize(cameraPosition - vW);
        if (dot(n, v) < 0.) n = -n;
        vec3 r = reflect(-v, n);
        float glass = step(.9, vGloss), steel = step(.2, vGloss) * step(vGloss, .45), paint = step(.45, vGloss) * (1. - glass);
        float sun = max(dot(n, uSun), 0.);
        float clear_ = sun > 0. || vGloss > .1 ? shade(vW, n) : 0.;
        float ao = mix(.5, 1., smoothstep(0., .8, vY));
        vec3 o = c * (uSunCol * sun * clear_ + mix(uBounce, uSky, n.y * .5 + .5) * ao) * (1. - .25 * steel);
        float f = pow(1. - max(dot(n, v), 0.), 5.);
        float mirror = glass * (.24 + .7 * f) + paint * (.045 + .55 * f) + steel * (.26 + .4 * f);
        o = mix(o, around_(r) * mix(vec3(1.), c * 1.35 + .1, steel), mirror * ao);
        // The sun itself: a small hard spot on glass and paint, a long soft one on steel.
        float h = max(dot(r, uSun), 0.);
        o += uSunCol * clear_ * (pow(h, 900.) * 9. * (glass + paint) + pow(h, 60.) * .22 * paint + pow(h, 24.) * .30 * steel) * (1. - uNight);
        float on = max(smoothstep(.2, .65, uNight), uDeep);
        // Lamps are as bright as their colour. Windows with a glow show a lit, pale inside.
        vec3 lamp = glass > .5 ? inside(vInk.a > .95 ? 1.98 : 1.28) : c * 2.6 + .05 * vInk.rgb;
        o = mix(o, lamp, vInk.a * on * (glass > .5 ? .86 : 1.));
        // By day you can just make them out.
        if (glass > .5 && vInk.a > .8) o = mix(o, inside(vInk.a > .95 ? 1.98 : 1.28) * .5, (1. - on) * .24 * (1. - f));
        o += c * vInk.a * (1. - glass) * .5 * (1. - on);
        o += c * vec3(1., .78, .54) * on * (1. - vInk.a) * mix(.20, .62, uDeep);
        gl_FragColor = vec4(air(o, vW), 1.);
      }`,
  });
}

/** Draws only how far away things are from the sun. */
export const solidShadow = new ShaderMaterial({
  vertexShader: /* glsl */ `void main() {
${place}
 gl_Position = projectionMatrix * viewMatrix * M * vec4(position, 1.); }`,
  fragmentShader: 'void main() {}',
  colorWrite: false,
});
