import { BufferAttribute, BufferGeometry, DoubleSide, Group, Mesh, ShaderMaterial } from 'three';
import { load, undelta } from './data';
import { env, LIGHT } from './env';
import type { Terrain } from './terrain';

/**
 * Lakes, parks and roads lie flat on the ground. Instead of lifting them, which
 * shows from the side, they are nudged towards the camera in depth only.
 */
export const NUDGE = /* glsl */ `
vec4 nudge(vec4 p, float k) { p.z -= k * p.w * .00022; return p; }
`;

function flat(x: Int32Array, z: Int32Array, index: Uint32Array, terrain: Terrain, lift: number) {
  const position = new Float32Array(x.length * 3);
  for (let i = 0; i < x.length; i += 1) {
    position[i * 3] = x[i]!;
    position[i * 3 + 1] = terrain.height(x[i]!, z[i]!) + lift;
    position[i * 3 + 2] = z[i]!;
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(position, 3));
  g.setIndex(new BufferAttribute(index, 1));
  return g;
}

export async function makeLand(terrain: Terrain, signal: AbortSignal) {
  const { arrays } = await load('land.bin', signal);
  const index = (key: string) => {
    const a = undelta(arrays[key] as Int32Array);
    return new Uint32Array(a.buffer, a.byteOffset, a.length);
  };
  const line = (key: string) => undelta(arrays[key] as Int32Array);
  const vertexShader = /* glsl */ `
    ${NUDGE}
    varying vec3 vW;
    void main() {
      vW = position;
      gl_Position = nudge(projectionMatrix * viewMatrix * vec4(position, 1.), LEVEL);
    }`;
  const green = new Mesh(
    flat(line('gx'), line('gz'), index('gi'), terrain, 0.1),
    new ShaderMaterial({
      uniforms: env,
      side: DoubleSide,
      depthWrite: false,
      defines: { LEVEL: '1.0' },
      vertexShader,
      fragmentShader: /* glsl */ `
        ${LIGHT}
        varying vec3 vW;
        void main() {
          float n = noise2(vW.xz * .013) * .6 + noise2(vW.xz * .06) * .4, f = noise2(vW.xz * .9);
          vec3 c = mix(vec3(.105, .185, .05), vec3(.22, .29, .10), n) * (.82 + f * .36);
          c = mix(c, vec3(.42, .28, .17), smoothstep(.66, .86, noise2(vW.xz * .024 + 4.)) * .5);
          float far = distance(vW, cameraPosition);
          c = mix(c, vec3(.34, .31, .13), smoothstep(.52, .8, noise2(vW.xz * .5)) * .45 * smoothstep(300., 60., far)) * grit(vW.xz, far);
          gl_FragColor = vec4(air(lit(c, vec3(0, 1, 0), vW, 1.), vW), 1.);
        }`,
    }),
  );
  green.renderOrder = 1;
  const water = new Mesh(
    flat(line('wx'), line('wz'), index('wi'), terrain, 0.2),
    new ShaderMaterial({
      uniforms: env,
      side: DoubleSide,
      depthWrite: false,
      defines: { LEVEL: '2.0' },
      vertexShader,
      fragmentShader: /* glsl */ `
        ${LIGHT}
        varying vec3 vW;
        void main() {
          vec3 v = normalize(cameraPosition - vW);
          float far = distance(vW, cameraPosition);
          vec2 p = vW.xz * .17 + vec2(noise2(vW.xz * .05) * 3., 0.) + uTime * vec2(.16, .11), q = vW.zx * .46 - uTime * vec2(.19, .23);
          float calm = exp(-far * .0016);
          vec3 n = normalize(vec3((noise2(p) - noise2(p + vec2(.7, 0))) * .16 * calm + (noise2(q) - .5) * .05 * calm, 1., (noise2(p) - noise2(p + vec2(0, .7))) * .16 * calm + (noise2(q + 5.) - .5) * .05 * calm));
          float fres = .04 + .96 * pow(1. - max(dot(n, v), 0.), 4.5);
          vec3 r = reflect(-v, n);
          vec3 sky = mix(uHaze, uZenith, pow(clamp(r.y, 0., 1.), .55));
          // Lakes here are green with weed near the edge and dark in the middle.
          vec3 deep = mix(vec3(.030, .085, .075), vec3(.08, .13, .07), noise2(vW.xz * .006)) * (uSky * 1.2 + uSunCol * .22 * max(uSun.y, 0.));
          float s = shade(vW, vec3(0, 1, 0));
          float glint = pow(max(dot(r, uSun), 0.), 240.) * 5. + pow(max(dot(r, uSun), 0.), 24.) * .16;
          vec3 c = mix(deep, sky, fres) + uSunCol * glint * s * (1. - uNight * .7);
          gl_FragColor = vec4(air(c, vW), 1.);
        }`,
    }),
  );
  water.renderOrder = 2;
  const paved = new Mesh(
    flat(line('ax'), line('az'), index('ai'), terrain, 0.15),
    new ShaderMaterial({
      uniforms: env,
      side: DoubleSide,
      depthWrite: false,
      defines: { LEVEL: '1.5' },
      vertexShader,
      fragmentShader: /* glsl */ `
        ${LIGHT}
        varying vec3 vW;
        void main() {
          vec2 slab = abs(fract(vW.xz / 15.) - .5);
          float joint = smoothstep(.49, .5, max(slab.x, slab.y)) * smoothstep(900., 200., distance(vW, cameraPosition));
          vec3 c = vec3(.34, .335, .32) * (.86 + .2 * noise2(vW.xz * .05) + .1 * noise2(vW.xz * .7)) * (1. - joint * .25);
          gl_FragColor = vec4(air(lit(c, vec3(0, 1, 0), vW, 1.) + vec3(1., .8, .55) * uNight * .05, vW), 1.);
        }`,
    }),
  );
  paved.renderOrder = 2;
  const group = new Group();
  group.add(green, water, paved);
  return group;
}
