import {
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  Group,
  LinearFilter,
  Mesh,
  RGFormat,
  ShaderMaterial,
  Vector2,
  Vector4,
} from 'three';
import { load } from './data';
import { env, LIGHT } from './env';

interface GroundMeta {
  rows: number;
  cols: number;
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  first: number;
  scale: number;
}
interface FarMeta {
  w: number;
  h: number;
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}

/** The real height of the land, in metres above the sea. */
export class Terrain {
  readonly group = new Group();

  private constructor(
    private readonly h: Float32Array,
    private readonly m: GroundMeta,
  ) {}

  static async load(signal: AbortSignal) {
    const [ground, far] = await Promise.all([
      load<GroundMeta>('terrain.bin', signal),
      load<FarMeta>('far.bin', signal),
    ]);
    const { rows, cols, first, scale } = ground.meta;
    const d = ground.arrays.d!;
    const h = new Float32Array(rows * cols);
    for (let r = 0; r < rows; r += 1) {
      let v = r === 0 ? first : h[(r - 1) * cols]! * scale + d[r * cols]!;
      h[r * cols] = v / scale;
      for (let c = 1; c < cols; c += 1) {
        v += d[r * cols + c]!;
        h[r * cols + c] = v / scale;
      }
    }
    const t = new Terrain(h, ground.meta);
    t.build(far.arrays.b as Uint8Array, far.arrays.g as Uint8Array, far.meta);
    return t;
  }

  height(x: number, z: number) {
    const { x0, x1, z0, z1, cols, rows } = this.m;
    const u = Math.min(cols - 1.001, Math.max(0, ((x - x0) / (x1 - x0)) * (cols - 1)));
    const v = Math.min(rows - 1.001, Math.max(0, ((z - z0) / (z1 - z0)) * (rows - 1)));
    const a = Math.floor(u);
    const b = Math.floor(v);
    const fu = u - a;
    const fv = v - b;
    const i = b * cols + a;
    const h = this.h;
    return (
      (h[i]! * (1 - fu) + h[i + 1]! * fu) * (1 - fv) +
      (h[i + cols]! * (1 - fu) + h[i + cols + 1]! * fu) * fv
    );
  }

  private build(built: Uint8Array, green: Uint8Array, far: FarMeta) {
    const { rows, cols, x0, x1, z0, z1 } = this.m;
    const dx = (x1 - x0) / (cols - 1);
    const dz = (z1 - z0) / (rows - 1);
    const both = new Uint8Array(built.length * 2);
    for (let i = 0; i < built.length; i += 1) {
      both[i * 2] = (built[i]! * 255) / 31;
      both[i * 2 + 1] = (green[i]! * 255) / 15;
    }
    const map = new DataTexture(both, far.w, far.h, RGFormat);
    map.magFilter = LinearFilter;
    map.minFilter = LinearFilter;
    map.unpackAlignment = 1;
    map.needsUpdate = true;
    const material = new ShaderMaterial({
      uniforms: {
        ...env,
        uMap: { value: map },
        uBox: { value: new Vector4(far.x0, far.z0, far.x1 - far.x0, far.z1 - far.z0) },
        uTexel: { value: new Vector2(1 / far.w, 1 / far.h) },
      },
      vertexShader: /* glsl */ `
        varying vec3 vW; varying vec3 vN;
        void main() {
          vW = (modelMatrix * vec4(position, 1.)).xyz; vN = normal;
          gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
        }`,
      fragmentShader: /* glsl */ `
        ${LIGHT}
        varying vec3 vW; varying vec3 vN;
        uniform sampler2D uMap; uniform vec4 uBox;
        void main() {
          vec2 uv = (vW.xz - uBox.xy) / uBox.zw;
          vec2 m = texture2D(uMap, uv).rg;
          float far = distance(vW, cameraPosition);
          float n = noise2(vW.xz * .0021) * .6 + noise2(vW.xz * .0093) * .4;
          float fine = noise2(vW.xz * .11) * .5 + noise2(vW.xz * .47) * .5;
          // Fields: patches of crop, fallow and the red soil of the Deccan.
          vec2 cell = floor(vW.xz / 150. + n * 1.3);
          float plot = hash2(cell);
          vec3 soil = mix(vec3(.36, .18, .105), vec3(.45, .31, .19), n);
          vec3 crop = mix(vec3(.13, .20, .065), vec3(.27, .285, .125), plot);
          vec3 land = mix(soil, crop, smoothstep(.22, .5, plot * .55 + n * .55));
          // Inside the city, open ground is mostly grass and dust, not ploughed red earth.
          float inner = smoothstep(15000., 8000., length(vW.xz - vec2(0., 800.)));
          land = mix(land, mix(vec3(.20, .25, .10), vec3(.40, .34, .24), smoothstep(.35, .7, n * .6 + fine * .4)), inner * .8);
          vec3 wood = mix(vec3(.05, .105, .03), vec3(.11, .17, .05), n);
          vec3 town = mix(vec3(.36, .33, .29), vec3(.45, .415, .375), fine * .6 + n * .4);
          // Seen from high up, single houses are gone and their roofs make the colour.
          float high = smoothstep(3500., 11000., far);
          float speck = noise2(vW.xz * .028) * .55 + noise2(vW.xz * .071) * .45;
          vec3 roofs = mix(vec3(.17, .165, .165), vec3(.56, .53, .50), smoothstep(.3, .75, speck));
          town = mix(town, mix(town, roofs, .8), high);
          float b = smoothstep(.05, .34, m.r + (n - .5) * .1);
          vec3 c = mix(land, town, b);
          c = mix(c, wood, smoothstep(.1, .6, m.g));
          // Trees between the houses.
          c = mix(c, wood * 1.15, b * smoothstep(.56, .8, noise2(vW.xz * .019 + 7.)) * .5 * (1. - m.r));
          c *= .9 + fine * .2 * (1. - high);
          float close = smoothstep(300., 60., far);
          // Dry grass and bare earth between the green, and worn paving between houses.
          c = mix(c, mix(vec3(.37, .31, .17), vec3(.15, .22, .06), smoothstep(.3, .62, noise2(vW.xz * .7) * .6 + fine * .4)), close * .5 * (1. - b));
          vec2 slab = abs(fract(vW.xz / 1.4 + .5 * step(1., mod(vW.zx / 1.4, 2.))) - .5);
          c *= 1. - .10 * b * close * smoothstep(.47, .5, max(slab.x, slab.y));
          c *= grit(vW.xz, far);
          vec3 N = normalize(vN);
          // Slopes are gentle here, so their light is pushed a little, as on a printed map.
          N = normalize(vec3(N.x * 2.2, N.y, N.z * 2.2));
          // Seen through kilometres of air the ground would look washed out. This gives it back its depth.
          c = mix(c, c * mix(vec3(.66), c * 2.6, .35), high);
          c = lit(c, N, vW, 1.);
          float lamps = uNight * smoothstep(.06, .5, m.r);
          // Night from above: streets show as embers, a few of them bright.
          float ember = pow(noise2(vW.xz * .021) * noise2(vW.xz * .057 + 3.) * 1.9, 3.);
          c += mix(vec3(1., .55, .22), vec3(1., .82, .6), step(.6, hash2(floor(vW.xz / 400.)))) * lamps * (.012 + high * (.03 + ember * .5));
          gl_FragColor = vec4(air(c, vW), 1.);
        }`,
    });
    const SPAN = 64;
    for (let r = 0; r < rows - 1; r += SPAN) {
      for (let c = 0; c < cols - 1; c += SPAN) {
        const r1 = Math.min(rows - 1, r + SPAN);
        const c1 = Math.min(cols - 1, c + SPAN);
        let [lo, hi] = [Infinity, -Infinity];
        for (let i = r; i <= r1; i += 2)
          for (let j = c; j <= c1; j += 2) {
            lo = Math.min(lo, this.h[i * cols + j]!);
            hi = Math.max(hi, this.h[i * cols + j]!);
          }
        // Flat land needs fewer points.
        const step = hi - lo > 130 ? 1 : 2;
        const list = (from: number, to: number) => {
          const out: number[] = [];
          for (let i = from; i < to; i += step) out.push(i);
          out.push(to);
          return out;
        };
        const R = list(r, r1);
        const C = list(c, c1);
        const position = new Float32Array(R.length * C.length * 3);
        const normal = new Float32Array(R.length * C.length * 3);
        let k = 0;
        for (const i of R)
          for (const j of C) {
            const x = x0 + j * dx;
            const z = z0 + i * dz;
            position.set([x, this.h[i * cols + j]!, z], k);
            const e =
              this.h[i * cols + Math.min(cols - 1, j + 1)]! -
              this.h[i * cols + Math.max(0, j - 1)]!;
            const s =
              this.h[Math.min(rows - 1, i + 1) * cols + j]! -
              this.h[Math.max(0, i - 1) * cols + j]!;
            const l = Math.hypot(e / (2 * dx), 1, s / (2 * dz));
            normal.set([-e / (2 * dx) / l, 1 / l, -s / (2 * dz) / l], k);
            k += 3;
          }
        const index: number[] = [];
        const w = C.length;
        for (let i = 0; i + 1 < R.length; i += 1)
          for (let j = 0; j + 1 < w; j += 1) {
            const p = i * w + j;
            index.push(p, p + w, p + 1, p + 1, p + w, p + w + 1);
          }
        const g = new BufferGeometry();
        g.setAttribute('position', new BufferAttribute(position, 3));
        g.setAttribute('normal', new BufferAttribute(normal, 3));
        g.setIndex(index);
        g.computeBoundingSphere();
        const mesh = new Mesh(g, material);
        mesh.renderOrder = 0;
        this.group.add(mesh);
      }
    }
  }
}
