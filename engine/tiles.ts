import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CylinderGeometry,
  DataTexture,
  Group,
  IcosahedronGeometry,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  NearestFilter,
  RedFormat,
  ShaderMaterial,
  Sphere,
  Vector3,
  type Camera,
} from 'three';
import { hash, load, undelta } from './data';
import { env, LIGHT, SIGHT } from './env';
import type { Terrain } from './terrain';

const WIDTH = (v: number) => 2 ** (v / 28);
const QUARTER = Math.PI / 2 / 255;

const place = /* glsl */ `
  ${SIGHT}
  attribute vec4 aPos; attribute vec4 aDim;
  varying vec3 vW, vN; varying vec2 vUv; flat varying float vSeed, vTall, vWide;
  vec3 stand(vec3 p, out float ground) {
    float c = cos(aDim.z), s = sin(aDim.z);
    ground = aPos.y;
    return vec3(aPos.x + p.x * c + p.z * s, p.y, aPos.z - p.x * s + p.z * c);
  }
  /** A house in the line of sight goes down into the ground until you can look over it. */
  float low(float h) {
    vec2 q = (modelMatrix * vec4(aPos.x, 0., aPos.z, 1.)).xz;
    return min(duck(q, .5 * length(aDim.xy), aPos.y + h), max(h - .6, 0.));
  }
  float rise() { float t = clamp((uTime - uBorn) * .9 - fract(aDim.w * 7.13) * .9, 0., 1.); return 1. - pow(1. - t, 3.); }`;

const buildingVertex = /* glsl */ `
  uniform float uTime, uBorn;
  ${place}
  void main() {
    float h = aPos.w * rise();
    vec3 p = vec3(position.x * aDim.x, position.y < .5 ? -7. : h, position.z * aDim.y);
    float ground;
    vec3 w = stand(p, ground);
    vW = (modelMatrix * vec4(w.x, w.y + ground - low(h), w.z, 1.)).xyz;
    float c = cos(aDim.z), s = sin(aDim.z);
    vN = vec3(normal.x * c + normal.z * s, normal.y, -normal.x * s + normal.z * c);
    vUv = normal.y > .5 ? p.xz : vec2(abs(normal.x) > .5 ? p.z + aDim.y * .5 : p.x + aDim.x * .5, p.y);
    vWide = normal.y > .5 ? aDim.x : abs(normal.x) > .5 ? aDim.y : aDim.x;
    vSeed = aDim.w; vTall = aPos.w;
    SKIP
    gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
  }`;

const buildingFragment = /* glsl */ `
  ${LIGHT}
  varying vec3 vW, vN; varying vec2 vUv; flat varying float vSeed, vTall, vWide;

  // House paint, mixed from the colours you see from any flyover: lime wash, peach, mint, sky, butter, rose.
  vec3 paint(float k) {
    float i = floor(k * 12.);
    if (i < 2.) return vec3(.74, .725, .68);
    if (i < 3.) return vec3(.78, .70, .58);
    if (i < 4.) return vec3(.80, .53, .36);
    if (i < 5.) return vec3(.46, .66, .54);
    if (i < 6.) return vec3(.44, .60, .73);
    if (i < 7.) return vec3(.84, .68, .34);
    if (i < 8.) return vec3(.76, .46, .43);
    if (i < 9.) return vec3(.62, .60, .57);
    if (i < 10.) return vec3(.84, .80, .72);
    if (i < 11.) return vec3(.62, .36, .25);
    return vec3(.42, .46, .44);
  }
  vec3 roof(float k, float tall, float wide) {
    if (wide > 34. && tall < 13.) return k < .45 ? vec3(.47, .55, .61) : k < .7 ? vec3(.66, .68, .68) : vec3(.52, .42, .36);
    if (k < .46) return vec3(.46, .445, .425);
    if (k < .66) return vec3(.64, .63, .605);
    if (k < .80) return vec3(.57, .31, .21);
    if (k < .90) return vec3(.60, .40, .33);
    return vec3(.42, .52, .58);
  }
  void main() {
    vec3 n = normalize(vN);
    float s1 = fract(vSeed * 17.31), s2 = fract(vSeed * 41.77), s3 = fract(vSeed * 97.13);
    float far = distance(vW, cameraPosition);
    vec3 c; vec3 glow = vec3(0.); float ao = 1.;
    float evening = smoothstep(17.5, 19., uHour) * (1. - smoothstep(21.5, 24., uHour)) + step(uHour, 1.) * .0;
    float awake = uHour > 12. ? mix(.52, .1, smoothstep(21.5, 24., uHour)) : mix(.06, .3, smoothstep(5., 6.5, uHour));
    if (n.y > .5) {
      c = roof(s2, vTall, vWide) * (.86 + .28 * s3);
      float e = min(vWide * .5 - abs(vUv.x), 1e3);
      float w = fwidth(vUv.x) + .001;
      c *= 1. - .22 * smoothstep(.55 + w, .5, e) * smoothstep(.0, .1, e) * smoothstep(1400., 400., far);
      c *= .9 + .2 * noise2(vUv * .9 + vSeed * 50.);
      // A bulb on the terrace.
      glow = vec3(1., .74, .45) * (.008 + .5 * step(.86, s1) * step(length(vUv - (vec2(s2, s3) - .5) * vWide * .5), 1.1 + far * .0012));
    } else {
      bool office = vTall > 23. && s1 > .3;
      float fh = office ? 3.7 : 3.2, cw = office ? 1.7 + s2 * 1.5 : 2.5 + s2 * 1.4;
      vec2 cell = vec2(vUv.x / cw, vUv.y / fh);
      vec2 id = floor(cell), f = fract(cell);
      vec2 w = fwidth(cell) + 1e-4;
      float clear_ = smoothstep(.55, .16, max(w.x, w.y));
      vec3 wall = paint(s1) * (.70 + .34 * s3);
      // A second colour on the parapet and bands, as most houses have.
      vec3 trim = paint(fract(s1 * 3.7 + .31)) * .9;
      vec3 glass = mix(vec3(.10, .125, .14), uSky * .5 + uHaze * .16, .38 + .3 * s2);
      float win;
      if (office) {
        win = smoothstep(.06 - w.x, .06 + w.x, f.x) * smoothstep(.20 - w.y, .20 + w.y, f.y);
        wall = mix(vec3(.50, .52, .53), paint(s2) * .75, step(.55, s3));
      } else {
        win = smoothstep(.27 - w.x, .27 + w.x, f.x) * smoothstep(.73 + w.x, .73 - w.x, f.x) * smoothstep(.30 - w.y, .30 + w.y, f.y) * smoothstep(.76 + w.y, .76 - w.y, f.y);
        win *= step(.16, hash2(id + vSeed * 99.));
      }
      float average = office ? .75 : .17;
      win = mix(average, win, clear_);
      // Up close: the sky in the panes, a frame and a bar down the middle.
      float close = smoothstep(260., 90., far) * clear_;
      if (close > 0.) {
        vec3 r = reflect(normalize(vW - cameraPosition), n);
        vec3 seen = mix(uBounce * .35, mix(uHaze, uZenith, smoothstep(0., .7, r.y)), smoothstep(-.02, .12, r.y + .12 * (noise2(vW.xz * .25 + vW.y * .2) - .5)));
        glass = mix(glass, mix(vec3(.05, .06, .065), seen, .22 + .55 * pow(1. - max(dot(-normalize(vW - cameraPosition), n), 0.), 3.)), close);
        vec2 b = abs(f - .5);
        float bar = office ? step(f.y, .24) : max(smoothstep(.015 + w.x, .01, b.x), max(step(.205, b.x), step(.205, b.y)));
        glass = mix(glass, mix(trim * .5, vec3(.62, .60, .56), step(.5, s3)), bar * close * .85);
      }
      c = mix(wall, glass, win);
      if (!office) {
        // The concrete shade over each window, and its shadow.
        float ledge = smoothstep(.79 - w.y, .79, f.y) * smoothstep(.87 + w.y, .87, f.y) * smoothstep(.2, .24, f.x) * smoothstep(.8, .76, f.x);
        c = mix(c, trim * 1.05, ledge * clear_);
        c = mix(c, trim, smoothstep(vTall - 1.15, vTall - 1.05, vUv.y));
        c *= 1. - .16 * smoothstep(.07 + w.y, .03, f.y) * clear_;
        // Shops on the ground floor: a bright board above a shutter.
        if (s2 > .62 && vTall < 24.) {
          float shop = floor(vUv.x / 4.1);
          float k = hash2(vec2(shop, vSeed * 31.));
          vec3 board = k < .2 ? vec3(.75, .12, .10) : k < .4 ? vec3(.93, .72, .08) : k < .6 ? vec3(.10, .33, .62) : k < .75 ? vec3(.06, .45, .30) : k < .9 ? vec3(.9, .88, .84) : vec3(.8, .3, .1);
          float band = step(2.55, vUv.y) * step(vUv.y, 3.45);
          float open = step(vUv.y, 2.5) * step(.1, fract(vUv.x / 4.1)) * step(fract(vUv.x / 4.1), .9);
          float seen = smoothstep(700., 250., far);
          c = mix(c, mix(vec3(.10, .09, .085), vec3(.35, .37, .38), step(.5, k)), open * seen);
          c = mix(c, board, band * seen);
          float trading = smoothstep(5.5, 7., uHour) * (1. - smoothstep(21., 22.5, uHour));
          glow += (board * 1.2 * band + vec3(1., .82, .55) * .8 * open * step(k, .5)) * seen * trading;
        }
      }
      float on = step(1. - awake, hash2(id * 1.7 + vSeed * 7.));
      vec3 bulb = mix(vec3(1., .66, .33), vec3(.82, .92, 1.), step(.62, hash2(id + 3. + vSeed))) * (.5 + .7 * hash2(id + 9.));
      // Too far to see single windows: neighbouring ones join into bigger lights, so that towers still sparkle.
      float join = exp2(ceil(max(0., log2(max(w.x, w.y) * 2.6))));
      vec2 far2 = floor(cell / join);
      float some = step(1. - awake * .62, hash2(far2 * 1.7 + vSeed * 7.));
      vec3 away = mix(vec3(1., .66, .33), vec3(.82, .92, 1.), step(.66, hash2(far2 + 3. + vSeed))) * (.35 + .9 * hash2(far2 + 9.)) * some * mix(.45, .8, average);
      glow += mix(away + vec3(1., .7, .4) * awake * average * .07, bulb * on * win, clear_);
      ao = mix(.52, 1., smoothstep(0., 7., vUv.y));
    }
    vec3 o = lit(c, n, vW, ao) + glow * uNight * 1.35;
    gl_FragColor = vec4(air(o, vW), 1.);
  }`;

/** Stair room and water tank: the two things on nearly every roof in the city. */
function roofThings() {
  const parts: [BufferGeometry, number][] = [
    [new BoxGeometry(2.7, 2.7, 3.1).translate(0, 1.35, 0), 0],
    [new CylinderGeometry(0.72, 0.78, 1.35, 7).translate(0.1, 3.4, 0.5), 1],
    [new BoxGeometry(1.5, 0.9, 1.5).translate(-2.6, 0.45, 0.6), 2],
  ];
  const p: number[] = [];
  const n: number[] = [];
  const k: number[] = [];
  for (const [g, kind] of parts) {
    const flat = g.toNonIndexed();
    const [position, normal] = [
      flat.getAttribute('position').array,
      flat.getAttribute('normal').array,
    ];
    for (let i = 0; i < position.length; i += 9) {
      // Nobody sees the underside.
      if (normal[i + 1]! < -0.9) continue;
      for (let j = i; j < i + 9; j += 1) {
        p.push(position[j]!);
        n.push(normal[j]!);
      }
      k.push(kind, kind, kind);
    }
  }
  return { p: new Float32Array(p), n: new Float32Array(n), k: new Float32Array(k) };
}

const TREE_COLOURS = /* glsl */ `
  // 0 mixed green, 1 rain tree, 2 pink trumpet, 3 jacaranda, 4 gulmohar, 5 copperpod, 6 palm, 7 silver trumpet
  vec3 leaf(float k, float s) {
    vec3 g = mix(vec3(.045, .105, .028), vec3(.125, .20, .05), s);
    if (k > .5 && k < 1.5) g = mix(vec3(.065, .13, .035), vec3(.15, .215, .06), s);
    if (k > 5.5 && k < 6.5) g = vec3(.11, .19, .055);
    return g;
  }
  // How much of the crown is in flower this month.
  float bloom(float k, float m) {
    #define NEAR(a, w) max(0., 1. - min(abs(m - a), 12. - abs(m - a)) / w)
    if (k > 1.5 && k < 2.5) return NEAR(1.7, 3.2);
    if (k > 2.5 && k < 3.5) return NEAR(3.2, 1.8);
    if (k > 3.5 && k < 4.5) return NEAR(4.9, 1.7);
    if (k > 4.5 && k < 5.5) return NEAR(4.3, 2.1) * .8;
    if (k > 6.5) return NEAR(2.3, 1.6);
    return 0.;
  }
  vec3 petal(float k) {
    if (k < 2.5) return vec3(.93, .50, .66);
    if (k < 3.5) return vec3(.47, .38, .78);
    if (k < 4.5) return vec3(.86, .17, .06);
    return vec3(.95, .72, .08);
  }`;

function treeMaterial() {
  return new ShaderMaterial({
    uniforms: { ...env, uBorn: { value: 0 } },
    vertexShader: /* glsl */ `
      uniform float uTime, uBorn, uMonth;
      ${SIGHT}
      attribute vec4 aPos; attribute vec2 aKind; attribute float aBark;
      varying vec3 vW, vN; varying float vUp; flat varying vec3 vC, vPetal; flat varying float vBloom;
      ${TREE_COLOURS}
      void main() {
        float s = fract(aPos.x * 3.77 + aPos.z * 1.31), k = aKind.x;
        float t = clamp((uTime - uBorn) * .9 - s * .8, 0., 1.); t = 1. - pow(1. - t, 3.);
        float a = s * 6.283;
        vec3 p = position;
        // Broad crowns for rain trees and gulmohar, tall narrow ones for the trumpet trees.
        float broad = k > .5 && k < 1.5 ? 1.75 : k > 3.5 && k < 4.5 ? 1.45 : k > 1.5 && k < 2.5 ? .92 : k > 5.5 && k < 6.5 ? .62 : 1.1;
        float high = k > .5 && k < 1.5 ? .98 : k > 3.5 && k < 4.5 ? .78 : k > 5.5 && k < 6.5 ? 1.35 : 1.05;
        if (aBark < .5) p.xz *= broad;
        p.y *= high;
        float tall = 8.6 * high * aPos.w * t;
        t *= 1. - .92 * clamp(duck((modelMatrix * vec4(aPos.x, 0., aPos.z, 1.)).xz, 3.4 * broad * aPos.w, aPos.y + tall) / max(tall, .1), 0., 1.);
        p *= aPos.w * t;
        p.xz = mat2(cos(a), sin(a), -sin(a), cos(a)) * p.xz;
        p.x += sin(uTime * 1.1 + aPos.x) * .012 * max(p.y - 2., 0.);
        vec3 w = vec3(aPos.x + p.x, aPos.y + p.y - .3, aPos.z + p.z);
        vW = (modelMatrix * vec4(w, 1.)).xyz;
        vec3 nn = normal; nn.xz = mat2(cos(a), sin(a), -sin(a), cos(a)) * nn.xz;
        vN = nn; vUp = aBark < .5 ? normal.y : 0.;
        float b = bloom(k, uMonth) * smoothstep(.05, .5, fract(s * 13.7) + .25);
        vC = aBark > .5 ? vec3(.20, .155, .115) : leaf(k, fract(s * 7.1));
        vPetal = petal(k); vBloom = aBark > .5 ? 0. : b;
        gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
      }`,
    fragmentShader: /* glsl */ `
      ${LIGHT}
      varying vec3 vW, vN; varying float vUp; flat varying vec3 vC, vPetal; flat varying float vBloom;
      void main() {
        float far = distance(vW, cameraPosition);
        #ifdef LEAFY
          // Ragged edges: the crown thins out where it turns away.
          float rim = dot(normalize(vN), normalize(cameraPosition - vW));
          float gap = noise3(vW * 2.1) * .55 + noise3(vW * 6.7) * .45;
          if (length(vN) > .5 && vUp != 0. && rim < gap * .66 - .06) discard;
        #endif
        #ifdef LEAFY
          // Clumps of leaves, then single sprays of them up close.
          vec3 p = vW;
          float clump = noise3(p * 1.15), leafy = clump * .42 + noise3(p * 3.9 + 7.) * .34 + noise3(p * 11. + 3.) * .24;
          #define FLOWER noise3(p * 2.1 + 31.)
        #else
          vec2 p = vW.xz + vec2(vW.y * .83, -vW.y * .71);
          float clump = noise2(p * 1.35), leafy = clump * .5 + noise2(p * 4.3 + 7.) * .5;
          #define FLOWER noise2(p * 2.1 + 31.)
        #endif
        vec3 n = normalize(vN + (leafy - .5) * .9 * smoothstep(900., 100., far));
        // Flowers come in clusters, and cover the crown when the month is right.
        vec3 c = mix(vC, vPetal, smoothstep(.1, -.06, FLOWER * .6 + clump * .4 - vBloom * 1.02) * .92 * step(.01, vBloom));
        vec3 own = c;
        #ifdef LEAFY
          c *= mix(.74 + leafy * .55, .36 + leafy * 1.28, smoothstep(140., 40., far));
        #else
          c *= .74 + leafy * .55;
        #endif
        // Light through the leaves.
        float through = pow(max(dot(normalize(vW - cameraPosition), uSun), 0.), 3.) * .35;
        vec3 o = lit(c, n, vW, mix(.5, 1.1, vUp * .5 + .5)) + own * uSunCol * through * (1. - uNight);
        o += own * vec3(1., .7, .4) * uNight * .05;
        gl_FragColor = vec4(air(o, vW), 1.);
      }`,
  });
}

function treeShape(detail: 0 | 1 | 2) {
  const p: number[] = [];
  const n: number[] = [];
  const b: number[] = [];
  const blobs =
    detail === 2
      ? [
          [0, 6.5, 0, 2.9],
          [2.1, 5.5, 0.9, 2.2],
          [-1.7, 5.8, 1.6, 2.1],
          [0.2, 5.2, -2.2, 2.25],
        ]
      : detail === 1
        ? [
            [0.4, 6.4, 0.3, 3],
            [1.9, 5.5, 0.6, 2.4],
            [-1.5, 5.6, -0.6, 2.7],
          ]
        : [[0, 6, 0, 3.7]];
  for (const [x, y, z, r] of blobs as [number, number, number, number][]) {
    const g = new IcosahedronGeometry(1, detail === 2 ? 1 : 0);
    const a = g.getAttribute('position').array;
    for (let i = 0; i < a.length; i += 3) {
      const [vx, vy, vz] = [a[i]!, a[i + 1]!, a[i + 2]!];
      // Uneven, but the same for points that share a corner.
      const k =
        r *
        (0.86 +
          0.28 *
            hash(
              Math.round(vx * 50) * 73 +
                Math.round(vy * 50) * 179 +
                Math.round(vz * 50) * 283 +
                Math.round(x * 10),
            ));
      p.push(x + vx * k, y + vy * k * 0.74, z + vz * k);
      n.push(vx, vy, vz);
      b.push(0);
    }
  }
  if (detail > 0) {
    const g = new CylinderGeometry(0.16, 0.32, 5, detail === 2 ? 5 : 3, 1, true)
      .translate(0, 2.5, 0)
      .toNonIndexed();
    p.push(...g.getAttribute('position').array);
    n.push(...g.getAttribute('normal').array);
    for (let i = 0; i < g.getAttribute('position').count; i += 1) b.push(1);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(n), 3));
  g.setAttribute('aBark', new BufferAttribute(new Float32Array(b), 1));
  return g;
}

interface Tile {
  group: Group;
  x: number;
  z: number;
  houses: { x: number; z: number; walls: InstancedBufferGeometry; roofs: Mesh; count: number }[];
  trees: {
    x: number;
    z: number;
    mesh: Mesh;
    shapes: InstancedBufferGeometry[];
    near: ShaderMaterial;
    far: ShaderMaterial;
    count: number;
  }[];
}

export interface Detail {
  /** How far out squares of the city are loaded, in metres. */
  reach: number;
  /** Share of the buildings drawn in far squares. */
  density: number;
  trees: number;
}

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Streams the city in squares around the camera. Every box stands where a real building stands. */
export class Tiles {
  readonly group = new Group();
  private readonly live = new Map<string, Tile | null>();
  private index: Record<string, [number, number]> = {};
  private size = 2048;
  private loading = 0;
  private readonly seen: DataTexture;
  private readonly seenData = new Uint8Array(64 * 64);
  private readonly treeGeometry = [treeShape(0), treeShape(1), treeShape(2)] as const;
  private readonly unit = new BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  private readonly things = roofThings();
  private readonly shadow: ShaderMaterial;
  private readonly treeShadow: ShaderMaterial;
  private readonly house: ShaderMaterial;
  private readonly tree = treeMaterial();
  private readonly thing: ShaderMaterial;
  /** Shows squares complete at once, instead of letting the houses rise. */
  instant = false;
  detail: Detail = { reach: 5200, density: 1, trees: 1 };
  /** A place the camera will soon reach: its squares are fetched ahead of time. */
  ahead: { x: number; z: number } | null = null;
  /** Called when a square appears, so that the shadow is redrawn. */
  onChange = () => {};

  constructor(
    private readonly terrain: Terrain,
    private readonly signal: AbortSignal,
  ) {
    this.seen = new DataTexture(this.seenData, 64, 64, RedFormat);
    this.seen.magFilter = NearestFilter;
    this.seen.minFilter = NearestFilter;
    this.seen.needsUpdate = true;
    const uniforms = { ...env, uBorn: { value: 0 } };
    this.house = new ShaderMaterial({
      uniforms,
      vertexShader: buildingVertex.replace('SKIP', ''),
      fragmentShader: buildingFragment,
    });
    // The bottom of a box is never seen.
    this.shadow = new ShaderMaterial({
      uniforms,
      vertexShader: `varying float vx; ${buildingVertex.replace('SKIP', '')}`,
      fragmentShader: 'void main() {}',
      colorWrite: false,
    });
    this.treeShadow = new ShaderMaterial({
      uniforms: this.tree.uniforms,
      vertexShader: this.tree.vertexShader,
      fragmentShader: 'void main() {}',
      colorWrite: false,
    });
    this.thing = new ShaderMaterial({
      uniforms,
      vertexShader: /* glsl */ `
        uniform float uTime, uBorn;
        attribute float aPart; flat varying float vPart;
        ${place}
        void main() {
          float fits = step(7., min(aDim.x, aDim.y)) * step(aPos.w, 40.) * step(.12, fract(aDim.w * 5.7));
          float side = fract(aDim.w * 29.) < .5 ? -1. : 1.;
          vec3 p = position * fits;
          p.x += side * (aDim.x * .5 - 2.4) * fits; p.z += (fract(aDim.w * 53.) - .5) * (aDim.y - 4.) * fits;
          float h = aPos.w * rise(), down = low(h);
          // Gone as well when the house has gone down all the way.
          p.y = p.y * rise() * smoothstep(1., 4., h - down) + h - (1. - fits) * 4.;
          float ground; vec3 w = stand(p, ground);
          vW = (modelMatrix * vec4(w.x, w.y + ground - down, w.z, 1.)).xyz;
          float c = cos(aDim.z), s = sin(aDim.z);
          vN = vec3(normal.x * c + normal.z * s, normal.y, -normal.x * s + normal.z * c);
          vSeed = aDim.w; vPart = aPart; vUv = vec2(0.); vTall = 0.; vWide = 0.;
          gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
        }`,
      fragmentShader: /* glsl */ `
        ${LIGHT}
        varying vec3 vW, vN; varying vec2 vUv; flat varying float vSeed, vTall, vWide, vPart;
        void main() {
          float k = fract(vSeed * 61.3);
          vec3 c = vPart < .5 ? vec3(.68, .64, .58) * (.8 + .4 * k) : vPart < 1.5 ? (k < .55 ? vec3(.045, .045, .05) : k < .8 ? vec3(.10, .24, .48) : vec3(.78, .78, .76)) : vec3(.5, .5, .5);
          gl_FragColor = vec4(air(lit(c, normalize(vN), vW, 1.), vW), 1.);
        }`,
    });
  }

  async start() {
    const response = await fetch('/data/tiles.json', { signal: this.signal });
    const meta = (await response.json()) as {
      size: number;
      tiles: Record<string, [number, number]>;
    };
    this.index = meta.tiles;
    this.size = meta.size;
    const { arrays } = await load('big.bin', this.signal);
    const x = undelta(Int32Array.from(arrays.x!));
    const z = undelta(Int32Array.from(arrays.z!));
    const n = x.length;
    const geometry = this.instances(
      n,
      (i) => [x[i]!, z[i]!, arrays.w![i]!, arrays.d![i]!, arrays.a![i]!, arrays.h![i]!],
      0,
      0,
    );
    const uniforms = {
      ...env,
      uBorn: { value: -10 },
      uSeen: { value: this.seen },
      uSize: { value: this.size },
    };
    const big = new Mesh(
      geometry,
      new ShaderMaterial({
        uniforms,
        vertexShader: `uniform sampler2D uSeen; uniform float uSize;\n${buildingVertex.replace('SKIP', 'vec2 cell = floor(aPos.xz / uSize) + 32.5; if (texture2D(uSeen, cell / 64.).r > .5) vW.y = -9e4;')}`,
        fragmentShader: buildingFragment,
      }),
    );
    big.frustumCulled = false;
    this.group.add(big);
  }

  private instances(
    n: number,
    get: (i: number) => [x: number, z: number, w: number, d: number, a: number, h: number],
    ox: number,
    oz: number,
  ) {
    const pos = new Float32Array(n * 4);
    const dim = new Float32Array(n * 4);
    for (let i = 0; i < n; i += 1) {
      const [x, z, w, d, a, h] = get(i);
      pos.set([x, this.terrain.height(x + ox, z + oz), z, h], i * 4);
      // The same building gets the same colours near and far.
      dim.set(
        [WIDTH(w), WIDTH(d), a * QUARTER, hash(w * 7919 + d * 104729 + a * 1299709 + h * 15485863)],
        i * 4,
      );
    }
    const g = new InstancedBufferGeometry();
    g.setIndex(this.unit.getIndex());
    g.setAttribute('position', this.unit.getAttribute('position'));
    g.setAttribute('normal', this.unit.getAttribute('normal'));
    g.setAttribute('aPos', new InstancedBufferAttribute(pos, 4));
    g.setAttribute('aDim', new InstancedBufferAttribute(dim, 4));
    g.instanceCount = n;
    return g;
  }

  private async open(key: string) {
    this.loading += 1;
    try {
      const { arrays } = await load(`t/${key}.bin`, this.signal);
      const [i, j] = key.split('_').map(Number) as [number, number];
      const [ox, oz] = [i * this.size, j * this.size];
      const two = (a: ArrayLike<number>) => {
        const n = a.length / 2;
        return (k: number) => (a[k]! + a[n + k]! * 256) / 32;
      };
      const [bx, bz] = [two(arrays.bx!), two(arrays.bz!)];
      const { bw, bd, ba, bh, ts, tk } = arrays as Record<string, Uint8Array>;
      const group = new Group();
      group.position.set(ox, 0, oz);
      const tile: Tile = {
        group,
        x: ox + this.size / 2,
        z: oz + this.size / 2,
        houses: [],
        trees: [],
      };
      const born = { value: this.instant || calm() ? -10 : env.uTime.value };
      const own = (m: ShaderMaterial, defines?: Record<string, string>) => {
        const c = m.clone();
        c.uniforms = { ...m.uniforms, uBorn: born };
        if (defines) c.defines = defines;
        return c;
      };
      const [wall, shade, thing] = [own(this.house), own(this.shadow), own(this.thing)];
      const [near, far, treeShade] = [
        own(this.tree, { LEAFY: '' }),
        own(this.tree),
        own(this.treeShadow),
      ];
      /** Sorts things into smaller squares, so that only what is in view and close is drawn in full. */
      const split = (
        n: number,
        parts: number,
        x: (k: number) => number,
        z: (k: number) => number,
      ) => {
        const cells = Array.from({ length: parts * parts }, () => [] as number[]);
        const at = (v: number) =>
          Math.min(parts - 1, Math.max(0, Math.floor((v / this.size) * parts)));
        for (let k = 0; k < n; k += 1) cells[at(z(k)) * parts + at(x(k))]!.push(k);
        const step = this.size / parts;
        return cells
          .map((list, c) => ({
            list,
            x: ((c % parts) + 0.5) * step,
            z: (Math.floor(c / parts) + 0.5) * step,
            r: step * 0.78,
          }))
          .filter((c) => c.list.length > 0);
      };
      for (const cell of split(bw!.length, 2, bx, bz)) {
        // Biggest first, so that drawing fewer of them keeps the ones that matter.
        const order = cell.list.toSorted(
          (a, b) => bw![b]! + bd![b]! + bh![b]! * 2 - (bw![a]! + bd![a]! + bh![a]! * 2),
        );
        const g = this.instances(
          order.length,
          (k) => {
            const o = order[k]!;
            return [bx(o), bz(o), bw![o]!, bd![o]!, ba![o]!, bh![o]!];
          },
          ox,
          oz,
        );
        g.boundingSphere = new Sphere(
          new Vector3(cell.x, this.terrain.height(cell.x + ox, cell.z + oz) + 10, cell.z),
          cell.r,
        );
        const mesh = new Mesh(g, wall);
        mesh.userData.shadow = shade;
        const t = new InstancedBufferGeometry();
        t.setAttribute('position', new BufferAttribute(this.things.p, 3));
        t.setAttribute('normal', new BufferAttribute(this.things.n, 3));
        t.setAttribute('aPart', new BufferAttribute(this.things.k, 1));
        t.setAttribute('aPos', g.getAttribute('aPos'));
        t.setAttribute('aDim', g.getAttribute('aDim'));
        t.instanceCount = order.length;
        t.boundingSphere = g.boundingSphere;
        const roofs = new Mesh(t, thing);
        group.add(mesh, roofs);
        tile.houses.push({ x: cell.x + ox, z: cell.z + oz, walls: g, roofs, count: order.length });
      }
      const [tx, tz] = [two(arrays.tx!), two(arrays.tz!)];
      for (const cell of split(ts!.length, 4, tx, tz)) {
        const m = cell.list.length;
        const pos = new Float32Array(m * 4);
        const kind = new Float32Array(m * 2);
        for (const [n, k] of cell.list.entries()) {
          pos.set(
            [tx(k), this.terrain.height(tx(k) + ox, tz(k) + oz), tz(k), ts![k]! / 100],
            n * 4,
          );
          kind[n * 2] = tk![k]!;
        }
        const aPos = new InstancedBufferAttribute(pos, 4);
        const aKind = new InstancedBufferAttribute(kind, 2);
        const sphere = new Sphere(
          new Vector3(cell.x, this.terrain.height(cell.x + ox, cell.z + oz) + 8, cell.z),
          cell.r,
        );
        const shapes = this.treeGeometry.map((shape) => {
          const g = new InstancedBufferGeometry();
          for (const name of ['position', 'normal', 'aBark'])
            g.setAttribute(name, shape.getAttribute(name));
          g.setAttribute('aPos', aPos);
          g.setAttribute('aKind', aKind);
          g.instanceCount = m;
          g.boundingSphere = sphere;
          return g;
        });
        const mesh = new Mesh(shapes[0]!, far);
        mesh.userData.shadow = treeShade;
        group.add(mesh);
        tile.trees.push({ x: cell.x + ox, z: cell.z + oz, mesh, shapes, near, far, count: m });
      }
      this.live.set(key, tile);
      this.group.add(group);
      this.mark(i, j, true);
      this.onChange();
    } catch (error) {
      // A square that failed to arrive is asked for again later.
      if (!this.signal.aborted) this.live.delete(key);
      if (!(error instanceof DOMException) && !(error instanceof TypeError)) throw error;
    } finally {
      this.loading -= 1;
    }
  }

  private mark(i: number, j: number, on: boolean) {
    this.seenData[(j + 32) * 64 + i + 32] = on ? 255 : 0;
    this.seen.needsUpdate = true;
  }

  private close(key: string, tile: Tile) {
    this.group.remove(tile.group);
    const materials = new Set<ShaderMaterial>();
    const drop = (g: BufferGeometry, mesh: Mesh) => {
      for (const name of ['aPos', 'aDim', 'aKind']) g.deleteAttribute(name);
      g.dispose();
      materials.add(mesh.material as ShaderMaterial);
      if (mesh.userData.shadow) materials.add(mesh.userData.shadow as ShaderMaterial);
    };
    tile.group.traverse((o) => {
      if ('isMesh' in o) drop((o as Mesh).geometry, o as Mesh);
    });
    for (const t of tile.trees) {
      for (const g of t.shapes) drop(g, t.mesh);
      materials.add(t.near).add(t.far);
    }
    for (const m of materials) m.dispose();
    this.live.delete(key);
    const [i, j] = key.split('_').map(Number) as [number, number];
    this.mark(i, j, false);
  }

  /** True when every square close to a point is on screen. */
  ready(x: number, z: number, near = 1200) {
    for (const key of Object.keys(this.index)) {
      const [i, j] = key.split('_').map(Number) as [number, number];
      const d = Math.hypot((i + 0.5) * this.size - x, (j + 0.5) * this.size - z);
      if (d < near + this.size * 0.5 && !this.live.get(key)) return false;
    }
    return true;
  }

  /** Loads what is near the point the camera looks at, drops what is far, and thins out the distance. */
  update(camera: Camera, lookX: number, lookZ: number) {
    const { reach, density, trees } = this.detail;
    const e = camera.position;
    const up = Math.max(0, e.y - this.terrain.height(e.x, e.z));
    // From high up the separate houses can't be told apart, so the big ones and the painted ground are enough.
    const wanted = up > 9000 ? 0 : reach * (up > 4500 ? 0.75 : 1);
    const missing: [number, string][] = [];
    for (const key of Object.keys(this.index)) {
      const [i, j] = key.split('_').map(Number) as [number, number];
      const [x, z] = [(i + 0.5) * this.size, (j + 0.5) * this.size];
      const d = Math.min(Math.hypot(x - e.x, z - e.z), Math.hypot(x - lookX, z - lookZ) * 1.05);
      const soon = this.ahead ? Math.hypot(x - this.ahead.x, z - this.ahead.z) : Infinity;
      const tile = this.live.get(key);
      if (tile) {
        // From very high up every square is drawn the same way, so that none stands out.
        if (tile.group.visible !== up < 9500) {
          tile.group.visible = up < 9500;
          this.mark(i, j, tile.group.visible);
        }
        if (Math.min(d, soon) > reach * 1.5 + this.size) {
          this.close(key, tile);
          continue;
        }
        for (const h of tile.houses) {
          const eye = Math.hypot(h.x - e.x, h.z - e.z, up);
          const k = eye < 2200 ? 1 : eye < 3600 ? 0.75 : eye < 6000 ? 0.48 : 0.3;
          h.walls.instanceCount = Math.ceil(h.count * Math.min(1, k * density));
          h.roofs.visible = eye < 1500;
          (h.roofs.geometry as InstancedBufferGeometry).instanceCount =
            eye < 900 ? h.walls.instanceCount : Math.ceil(h.walls.instanceCount * 0.5);
        }
        for (const t of tile.trees) {
          // To the nearest edge of the square, not to its middle.
          const half = this.size / 8;
          const eye =
            Math.hypot(
              Math.max(0, Math.abs(t.x - e.x) - half),
              Math.max(0, Math.abs(t.z - e.z) - half),
              up,
            ) *
            (1.5 - trees * 0.5);
          const shape = t.shapes[eye < 260 ? 2 : eye < 900 ? 1 : 0]!;
          if (t.mesh.geometry !== shape) {
            t.mesh.geometry = shape;
            t.mesh.material = shape === t.shapes[2] ? t.near : t.far;
          }
          t.mesh.visible = eye < 8500;
          shape.instanceCount = Math.ceil(t.count * trees * (eye < 3000 ? 1 : 0.6));
        }
      } else if (tile === undefined && (d < wanted || soon < 2600))
        missing.push([Math.min(d < wanted ? d : Infinity, soon + 4000), key]);
    }
    missing.sort((a, b) => a[0] - b[0]);
    for (const [, key] of missing.slice(0, Math.max(0, 4 - this.loading))) {
      this.live.set(key, null);
      void this.open(key);
    }
  }

  get busy() {
    return this.loading > 0;
  }

  dispose() {
    for (const [key, tile] of this.live) if (tile) this.close(key, tile);
  }
}
