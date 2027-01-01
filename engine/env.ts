import { Color, Matrix4, Vector2, Vector3, Vector4, type IUniform, type Texture } from 'three';
import type { SunPosition } from '@/lib/sun';

/** Light, air and shadow. One set of values, shared by every material in the city. */
export const env = {
  uSun: { value: new Vector3(0.3, 0.8, 0.5) },
  uSunCol: { value: new Color(1, 1, 1) },
  uSky: { value: new Color(0.4, 0.5, 0.6) },
  uBounce: { value: new Color(0.2, 0.2, 0.18) },
  uHaze: { value: new Color(0.7, 0.75, 0.8) },
  uGlow: { value: new Color(1, 0.9, 0.7) },
  uZenith: { value: new Color(0.2, 0.4, 0.7) },
  /** 0 by day, 1 when it is dark. */
  uNight: { value: 0 },
  uFog: { value: 1 / 9000 },
  uTime: { value: 0 },
  /** Hour of the day, 0 to 24. Decides which windows are lit. */
  uHour: { value: 12 },
  /** 1 to 12. Decides which trees are in flower. */
  uMonth: { value: 1 },
  uShadow: { value: null as Texture | null },
  uShadowM: { value: new Matrix4() },
  uShadowOn: { value: 0 },
  uShadowSize: { value: 2048 },
  /** Real pixels for one metre, one metre away. */
  uPixels: { value: 1000 },
  /** How much of the sky is covered, and how hard it rains. 0 to 1. */
  uCloud: { value: 0.15 },
  uRain: { value: 0 },
  /** 1 inside a tunnel. */
  uDeep: { value: 0 },
  /** The line of sight: from the camera to the ground just before what it looks at. */
  uEye: { value: new Vector3() },
  uAim: { value: new Vector3() },
  /** The thing itself, and how wide the clear space around it should be, in metres. */
  uMark: { value: new Vector4(0, 0, 0, 10) },
  /** What opens up so that the ride can be seen: station roofs above this height, and decks within this many metres. */
  uOpen: { value: new Vector2(1e6, 0) },
  /** 1 when nothing may stand in the line of sight. */
  uClear: { value: 0 },
} satisfies Record<string, IUniform>;

export const LIGHT = /* glsl */ `
uniform vec3 uSun, uSunCol, uSky, uBounce, uHaze, uGlow, uZenith;
uniform float uNight, uFog, uTime, uHour, uMonth, uShadowOn, uShadowSize, uPixels, uCloud, uRain;
uniform sampler2D uShadow;
uniform mat4 uShadowM;

float hash1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise2(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y);
}

float hash3(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float noise3(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  vec2 e = vec2(0, 1);
  return mix(
    mix(mix(hash3(i), hash3(i + e.yxx), f.x), mix(hash3(i + e.xyx), hash3(i + e.yyx), f.x), f.y),
    mix(mix(hash3(i + e.xxy), hash3(i + e.yxy), f.x), mix(hash3(i + e.xyy), hash3(i + e.yyy), f.x), f.y), f.z);
}

// Grass, grit and dust: detail for ground that is close by.
float grit(vec2 p, float far) {
  float a = smoothstep(260., 50., far), b = smoothstep(80., 18., far);
  float g = 1.;
  if (a > 0.) g += ((noise2(p * 1.7) - .5) * .30 + (noise2(p * 4.9 + 3.) - .5) * .34) * a;
  if (b > 0.) g += (noise2(p * 15.) - .5) * .5 * b;
  return g;
}

float shade(vec3 wp, vec3 n) {
  if (uShadowOn < .5) return 1.;
  float slope = 1. - max(dot(n, uSun), 0.);
  vec4 s = uShadowM * vec4(wp + n * (.25 + slope * .9), 1.);
  vec3 c = s.xyz;
  vec2 edge = abs(c.xy - .5) * 2.;
  float fade = smoothstep(1., .86, max(edge.x, edge.y));
  if (fade <= 0. || c.z > 1.) return 1.;
  float t = 1. / uShadowSize, lit = 0.;
  float turn = hash2(gl_FragCoord.xy) * 6.283;
  vec2 r = vec2(cos(turn), sin(turn));
  for (int i = 0; i < 5; i++) {
    float a = float(i) * 2.39996, d = sqrt((float(i) + .5) / 5.) * 1.7;
    vec2 o = vec2(cos(a), sin(a)) * d;
    o = vec2(o.x * r.x - o.y * r.y, o.x * r.y + o.y * r.x) * t;
    lit += step(c.z - .0006, texture2D(uShadow, c.xy + o).r);
  }
  return mix(1., lit / 5., fade);
}

vec3 lit(vec3 albedo, vec3 n, vec3 wp, float ao) {
  float d = max(dot(n, uSun), 0.);
  float s = d > 0. ? shade(wp, n) : 0.;
  vec3 around = mix(uBounce, uSky, n.y * .5 + .5);
  return albedo * (uSunCol * d * s + around * ao);
}

vec3 air(vec3 c, vec3 wp) {
  vec3 v = wp - cameraPosition;
  float far = length(v);
  vec3 dir = v / max(far, .001);
  // Thinner air higher up: a low camera looks through more of it.
  float thin = exp(-max(cameraPosition.y - 920., 0.) * .00016);
  float f = 1. - exp(-pow(far * uFog * mix(.42, 1., thin), 1.35));
  float g = pow(max(dot(dir, uSun), 0.), 5.) * (1. - uNight);
  return mix(c, mix(uHaze, uGlow, g * .75), f);
}
`;

/** For vertex shaders: how many metres a thing has to go down, so that it does not hide what the camera looks at. */
export const SIGHT = /* glsl */ `
  uniform vec3 uEye, uAim; uniform vec4 uMark; uniform float uClear;
  float duck(vec2 q, float r, float top) {
    if (uClear < .004) return 0.;
    vec2 d = uAim.xz - uEye.xz; float len = max(length(d), 1.); d /= len;
    vec2 v = q - uEye.xz;
    float along = dot(v, d), off = abs(v.x * d.y - v.y * d.x);
    float wide = max(8., uMark.w * clamp(along / len, 0., 1.)) + r * .8;
    float k = (1. - smoothstep(wide, wide + 9., off)) * smoothstep(-r - 9., -r, along) * smoothstep(-2. - r * .5, 4., len - along);
    float line = mix(uEye.y, uAim.y, clamp((along + r * .7) / len, 0., 1.)) - 1.;
    return max(0., top - line) * k * uClear;
  }`;

interface Mood {
  at: number;
  sun: string;
  power: number;
  sky: string;
  bounce: string;
  haze: string;
  glow: string;
  zenith: string;
  night: number;
}

/** What the light looks like at each height of the sun, in degrees. Colours are picked by eye from photos of the city. */
const moods: readonly Mood[] = [
  {
    at: -14,
    sun: '#8fa6d8',
    power: 0.16,
    sky: '#1b2b4a',
    bounce: '#1a1a24',
    haze: '#18233c',
    glow: '#1c2740',
    zenith: '#060b19',
    night: 1,
  },
  {
    at: -6,
    sun: '#9a9fd0',
    power: 0.2,
    sky: '#33456e',
    bounce: '#2a2530',
    haze: '#6b5c80',
    glow: '#c27a72',
    zenith: '#16224a',
    night: 0.9,
  },
  {
    at: -1,
    sun: '#ff9d6b',
    power: 0.5,
    sky: '#6d79a6',
    bounce: '#4b3d42',
    haze: '#e0a08c',
    glow: '#ffb070',
    zenith: '#3f4f8c',
    night: 0.5,
  },
  {
    at: 4,
    sun: '#ffae66',
    power: 2.3,
    sky: '#8796bb',
    bounce: '#6b5646',
    haze: '#efc3a4',
    glow: '#ffcf8c',
    zenith: '#5378b4',
    night: 0.1,
  },
  {
    at: 14,
    sun: '#ffd9a6',
    power: 2.65,
    sky: '#92abc8',
    bounce: '#77685a',
    haze: '#d3d9da',
    glow: '#fff0cf',
    zenith: '#3f7cc0',
    night: 0,
  },
  {
    at: 40,
    sun: '#fff1da',
    power: 2.7,
    sky: '#94b2cf',
    bounce: '#7d7263',
    haze: '#c3d9e6',
    glow: '#fbf6e8',
    zenith: '#2f74c2',
    night: 0,
  },
  {
    at: 90,
    sun: '#fff8ec',
    power: 2.75,
    sky: '#9ab8d2',
    bounce: '#82786a',
    haze: '#d6e4ea',
    glow: '#ffffff',
    zenith: '#3478c6',
    night: 0,
  },
];

const a = new Color();
const b = new Color();

/** Sets the light for a position of the sun. At night the key light is a high, dim moon. */
export function setSun(sun: SunPosition, hour: number, month: number) {
  const { value: cloud } = env.uCloud;
  const i = Math.max(
    1,
    moods.findIndex((m) => m.at >= sun.altitude),
  );
  const [p, q] = [moods[i - 1]!, moods[i]!];
  const t = Math.min(1, Math.max(0, (sun.altitude - p.at) / (q.at - p.at)));
  const mix = (to: Color, from: string, next: string, k = 1) =>
    to.copy(a.set(from)).lerp(b.set(next), t).multiplyScalar(k);
  mix(env.uSunCol.value, p.sun, q.sun, p.power + (q.power - p.power) * t);
  mix(env.uSky.value, p.sky, q.sky, 0.78);
  mix(env.uBounce.value, p.bounce, q.bounce, 0.62);
  mix(env.uHaze.value, p.haze, q.haze);
  mix(env.uGlow.value, p.glow, q.glow);
  mix(env.uZenith.value, p.zenith, q.zenith);
  env.uNight.value = p.night + (q.night - p.night) * t;
  // Cloud takes strength from the sun and gives some of it back from all sides.
  const grey = Math.max(0, cloud - 0.2) / 0.8;
  env.uSunCol.value.multiplyScalar(1 - 0.62 * grey ** 1.6);
  env.uSky.value.multiplyScalar(1 + 0.3 * grey);
  const flat = a
    .copy(env.uHaze.value)
    .lerp(b.setRGB(0.62, 0.66, 0.7).multiplyScalar(1 - env.uNight.value * 0.9), 0.5);
  env.uHaze.value.lerp(flat, grey * 0.7);
  env.uZenith.value.lerp(flat, grey * 0.62);
  env.uGlow.value.lerp(flat, grey * 0.5);
  env.uHour.value = hour;
  env.uMonth.value = month;
  // Just after sunset the glow still comes from where the sun went down. Later the moon takes over.
  const moon = sun.altitude < -4;
  const alt = ((moon ? 52 : Math.max(sun.altitude, 2.5)) * Math.PI) / 180;
  const az = ((moon ? 130 : sun.azimuth) * Math.PI) / 180;
  env.uSun.value.set(Math.sin(az) * Math.cos(alt), Math.sin(alt), -Math.cos(az) * Math.cos(alt));
}
