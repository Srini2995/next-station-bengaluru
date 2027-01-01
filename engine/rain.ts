import { BufferAttribute, BufferGeometry, LineSegments, ShaderMaterial } from 'three';
import { hash } from './data';
import { env, LIGHT } from './env';

/** Rain around the camera: short lines that fall and start again at the top. Drawn only when it really rains. */
export function makeRain() {
  const n = 2600;
  const at = new Float32Array(n * 6);
  const end = new Float32Array(n * 2);
  for (let i = 0; i < n; i += 1) {
    const [x, y, z] = [hash(i * 3), hash(i * 3 + 1), hash(i * 3 + 2)];
    at.set([x, y, z, x, y, z], i * 6);
    end[i * 2 + 1] = 1;
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(at, 3));
  g.setAttribute('aEnd', new BufferAttribute(end, 1));
  const lines = new LineSegments(
    g,
    new ShaderMaterial({
      uniforms: env,
      transparent: true,
      depthWrite: false,
      vertexShader: /* glsl */ `
        uniform float uTime, uRain; attribute float aEnd; varying float vA;
        void main() {
          vec3 box = vec3(70., 46., 70.);
          vec3 p = position * box;
          p.y -= uTime * (26. + 9. * fract(position.x * 31.7));
          p.x += p.y * .08;
          // Stays around the camera, but doesn't move with it.
          p = mod(p - cameraPosition, box) - box * .5 + cameraPosition;
          p.y += aEnd * .9; p.x += aEnd * .07;
          vA = (1. - aEnd * .8) * step(fract(position.z * 57.3), .25 + .75 * uRain);
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
        }`,
      fragmentShader: `${LIGHT} varying float vA; void main() { gl_FragColor = vec4(mix(uHaze, vec3(1.), .25) * (.5 + .5 * (1. - uNight)), vA * .38 * min(1., uRain * 2.)); }`,
    }),
  );
  lines.frustumCulled = false;
  lines.visible = false;
  lines.renderOrder = 9;
  return lines;
}
