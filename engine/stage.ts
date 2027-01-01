import {
  HalfFloatType,
  LinearFilter,
  Mesh,
  OrthographicCamera,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector2,
  WebGLRenderer,
  WebGLRenderTarget,
  type Texture,
} from 'three';
import { env } from './env';

export interface Level {
  ratio: number;
  shadow: number;
  reach: number;
  density: number;
  trees: number;
  samples: number;
  bloom: boolean;
  traffic: number;
  /** Up to how many metres away vehicles are drawn with every detail. */
  close: number;
}

/** From a modest phone to a fast computer. The site moves between these by timing its own frames. */
export const LEVELS: readonly Level[] = [
  {
    ratio: 0.9,
    shadow: 0,
    reach: 2300,
    density: 0.5,
    trees: 0.35,
    samples: 0,
    bloom: false,
    traffic: 80,
    close: 45,
  },
  {
    ratio: 1,
    shadow: 1024,
    reach: 3000,
    density: 0.65,
    trees: 0.55,
    samples: 0,
    bloom: true,
    traffic: 150,
    close: 80,
  },
  {
    ratio: 1.25,
    shadow: 1024,
    reach: 3900,
    density: 0.85,
    trees: 0.8,
    samples: 4,
    bloom: true,
    traffic: 230,
    close: 120,
  },
  {
    ratio: 1.5,
    shadow: 2048,
    reach: 5000,
    density: 1,
    trees: 1,
    samples: 4,
    bloom: true,
    traffic: 310,
    close: 150,
  },
  {
    ratio: 2,
    shadow: 2048,
    reach: 6200,
    density: 1,
    trees: 1,
    samples: 4,
    bloom: true,
    traffic: 380,
    close: 190,
  },
];

const quad = 'varying vec2 vT; void main() { vT = uv; gl_Position = vec4(position.xy, 0., 1.); }';

/** The renderer, and the finishing of every picture: glow, soft focus at the edges, and colour. */
export class Stage {
  readonly renderer: WebGLRenderer;
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(38, 1, 1, 90_000);
  level: Level = LEVELS[2]!;
  private readonly flat = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly screen = new Scene();
  private readonly plane = new Mesh(new PlaneGeometry(2, 2));
  private main: WebGLRenderTarget | null = null;
  private half: WebGLRenderTarget[] = [];
  private readonly pick: ShaderMaterial;
  private readonly blur: ShaderMaterial;
  private readonly finish: ShaderMaterial;
  /** 0 is sharp everywhere, 1 looks like a photo of a scale model. */
  soften = 0;
  /** Darkens the picture for a cut. */
  fade = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: 'high-performance',
      stencil: false,
    });
    this.renderer.autoClear = false;
    this.renderer.info.autoReset = false;
    this.plane.frustumCulled = false;
    this.screen.add(this.plane);
    const texture = { value: null as Texture | null };
    this.pick = new ShaderMaterial({
      uniforms: { uT: texture, uNight: env.uNight },
      vertexShader: quad,
      fragmentShader:
        'uniform sampler2D uT; uniform float uNight; varying vec2 vT; void main() { vec3 c = min(texture2D(uT, vT).rgb, vec3(6.)); float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(mix(1.05, .34, uNight), mix(2.2, 1.1, uNight), l), 1.); }',
      depthTest: false,
    });
    this.blur = new ShaderMaterial({
      uniforms: { uT: { value: null }, uD: { value: new Vector2() } },
      vertexShader: quad,
      fragmentShader: `uniform sampler2D uT; uniform vec2 uD; varying vec2 vT;
        void main() { vec3 c = texture2D(uT, vT).rgb * .1964; 
          c += (texture2D(uT, vT + uD * 1.4117).rgb + texture2D(uT, vT - uD * 1.4117).rgb) * .2969;
          c += (texture2D(uT, vT + uD * 3.2941).rgb + texture2D(uT, vT - uD * 3.2941).rgb) * .0945;
          c += (texture2D(uT, vT + uD * 5.1765).rgb + texture2D(uT, vT - uD * 5.1765).rgb) * .0104; gl_FragColor = vec4(c, 1.); }`,
      depthTest: false,
    });
    this.finish = new ShaderMaterial({
      uniforms: {
        uT: { value: null },
        uB0: { value: null },
        uB1: { value: null },
        uSize: { value: new Vector2() },
        uSoft: { value: 0 },
        uFade: { value: 0 },
        uBloom: { value: 1 },
        uTime: env.uTime,
        uNight: env.uNight,
      },
      vertexShader: quad,
      fragmentShader: /* glsl */ `
        uniform sampler2D uT, uB0, uB1; uniform vec2 uSize; uniform float uSoft, uFade, uBloom, uTime, uNight; varying vec2 vT;
        float rand(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        // A film-like curve (Hable's shape with softer shoulders), so bright lime-washed walls keep their colour.
        vec3 curve(vec3 x) { return ((x * (.22 * x + .03) + .002) / (x * (.22 * x + .30) + .06)) - .0333; }
        void main() {
          vec2 p = vT - .5;
          float band = smoothstep(.10, .52, abs(p.y + .03)) * uSoft;
          vec3 c = vec3(0.);
          if (band > .01) {
            float turn = rand(gl_FragCoord.xy) * 6.283, w = 0.;
            for (int i = 0; i < 14; i++) {
              float a = float(i) * 2.39996 + turn, r = sqrt((float(i) + .5) / 14.) * band * 9.;
              c += texture2D(uT, vT + vec2(cos(a), sin(a)) * r * (uSize.y / 900.) / uSize).rgb; w += 1.;
            }
            c /= w;
          } else c = texture2D(uT, vT).rgb;
          c += (texture2D(uB0, vT).rgb * .5 + texture2D(uB1, vT).rgb * .85) * uBloom * mix(.16, .62, uNight);
          // The curve is applied to brightness first and only partly to each colour, so strong paint stays itself.
          float b0 = max(dot(c, vec3(.2126, .7152, .0722)), 1e-4);
          vec3 whole = c * (curve(vec3(b0 * 1.62)).r / curve(vec3(5.4)).r) / b0;
          c = mix(whole, curve(c * 1.62) / curve(vec3(5.4)), .62);
          c = clamp(c, 0., 1.);
          c = mix(c, c * c * (3. - 2. * c), .42);
          // Warm highlights, cool shadows.
          float l = dot(c, vec3(.2126, .7152, .0722));
          c = mix(vec3(l), c, 1.1);
          c += (vec3(.016, .006, -.016) * smoothstep(.35, .95, l) + vec3(-.008, .0, .014) * smoothstep(.4, .0, l)) * (1. - uNight * .5);
          c *= 1. - dot(p, p) * .42;
          c = pow(max(c, 0.), vec3(1. / 2.2));
          c += (rand(vT * uSize + fract(uTime) * 61.) - .5) * .022;
          gl_FragColor = vec4(c * (1. - uFade), 1.);
        }`,
      depthTest: false,
    });
  }

  resize(width: number, height: number) {
    const ratio = Math.min(
      this.level.ratio,
      Math.max(1, globalThis.devicePixelRatio || 1) * (this.level.ratio < 1 ? 0.9 : 1),
    );
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(width, height, false);
    const [w, h] = [Math.round(width * ratio), Math.round(height * ratio)];
    this.camera.aspect = width / Math.max(1, height);
    this.main?.dispose();
    for (const t of this.half) t.dispose();
    this.main = new WebGLRenderTarget(w, h, { type: HalfFloatType, samples: this.level.samples });
    this.half = [4, 4, 16, 16].map(
      (k) =>
        new WebGLRenderTarget(Math.max(2, Math.ceil(w / k)), Math.max(2, Math.ceil(h / k)), {
          type: HalfFloatType,
          depthBuffer: false,
          minFilter: LinearFilter,
        }),
    );
    (this.finish.uniforms.uSize!.value as Vector2).set(w, h);
  }

  private pass(material: ShaderMaterial, to: WebGLRenderTarget | null) {
    this.plane.material = material;
    this.renderer.setRenderTarget(to);
    this.renderer.render(this.screen, this.flat);
  }

  render() {
    const r = this.renderer;
    r.info.reset();
    this.camera.updateProjectionMatrix();
    env.uPixels.value = (this.main!.height / 2) * this.camera.projectionMatrix.elements[5]!;
    r.setRenderTarget(this.main);
    r.clear();
    r.render(this.scene, this.camera);
    const [a, b, c, d] = this.half as [
      WebGLRenderTarget,
      WebGLRenderTarget,
      WebGLRenderTarget,
      WebGLRenderTarget,
    ];
    if (this.level.bloom) {
      this.pick.uniforms.uT!.value = this.main!.texture;
      this.pass(this.pick, a);
      const soft = (from: WebGLRenderTarget, to: WebGLRenderTarget, x: number, y: number) => {
        this.blur.uniforms.uT!.value = from.texture;
        (this.blur.uniforms.uD!.value as Vector2).set(x / to.width, y / to.height);
        this.pass(this.blur, to);
      };
      soft(a, b, 1, 0);
      soft(b, a, 0, 1);
      soft(a, d, 1, 0);
      soft(d, c, 0, 1);
      soft(c, d, 1.4, 0);
      soft(d, c, 0, 1.4);
    }
    const u = this.finish.uniforms;
    u.uT!.value = this.main!.texture;
    u.uB0!.value = a.texture;
    u.uB1!.value = c.texture;
    u.uBloom!.value = this.level.bloom ? 1 : 0;
    u.uSoft!.value = this.level.samples > 0 ? this.soften : 0;
    u.uFade!.value = this.fade;
    this.pass(this.finish, null);
  }

  dispose() {
    this.main?.dispose();
    for (const t of this.half) t.dispose();
    this.renderer.dispose();
  }
}
