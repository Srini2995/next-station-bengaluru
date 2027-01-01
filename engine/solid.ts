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

  geometry() {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.p), 3));
    const n = new Int8Array(this.n.length);
    for (let i = 0; i < n.length; i += 1) n[i] = Math.round(this.n[i]! * 127);
    g.setAttribute('normal', new BufferAttribute(n, 3, true));
    g.setAttribute('aInk', new BufferAttribute(new Uint8Array(this.c), 4, true));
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
export function solidMaterial(extra: Record<string, IUniform> = {}) {
  return new ShaderMaterial({
    uniforms: { ...env, ...extra },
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
      void main() {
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

/** Draws only how far away things are from the sun. */
export const solidShadow = new ShaderMaterial({
  vertexShader: /* glsl */ `void main() {
${place}
 gl_Position = projectionMatrix * viewMatrix * M * vec4(position, 1.); }`,
  fragmentShader: 'void main() {}',
  colorWrite: false,
});
