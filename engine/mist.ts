import { DoubleSide, Mesh, PlaneGeometry, ShaderMaterial } from 'three';
import { env, LIGHT } from './env';

/** The sea of cloud that fills the plain below Nandi Hills on cool mornings. */
export function makeMist() {
  const cover = { value: 0 };
  const mesh = new Mesh(
    new PlaneGeometry(46_000, 46_000, 1, 1).rotateX(-Math.PI / 2),
    new ShaderMaterial({
      uniforms: { ...env, uCover: cover },
      side: DoubleSide,
      transparent: true,
      depthWrite: false,
      vertexShader:
        'varying vec3 vW; void main() { vW = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }',
      fragmentShader: /* glsl */ `
        ${LIGHT}
        uniform float uCover; varying vec3 vW;
        float puff(vec2 p) { return noise2(p) * .5 + noise2(p * 2.3 + 4.) * .28 + noise2(p * 5.1 + 9.) * .15 + noise2(p * 11.) * .07; }
        void main() {
          vec2 p = vW.xz * .00085 + vec2(uTime * .0035, uTime * .0012);
          float here = puff(p), lee = puff(p - uSun.xz * .12);
          float k = smoothstep(.34, .58, here + uCover * .16 - .08) * uCover;
          // Lit from the side: the face turned to the sun glows, the far one is blue.
          float side = clamp(.5 + (here - lee) * 3.2, 0., 1.);
          vec3 c = mix(uSky * .9 + uHaze * .12, uSunCol * .30 + uGlow * .42, side * (1. - uNight * .7));
          float edge = smoothstep(21000., 12000., length(vW.xz - vec2(10111., -43017.)));
          float near = smoothstep(20., 260., distance(vW, cameraPosition));
          gl_FragColor = vec4(air(c, vW), k * edge * near * .93);
        }`,
    }),
  );
  mesh.position.set(10_111, 1120, -43_017);
  mesh.renderOrder = 8;
  /** Mist forms before dawn from September to February, and is gone by half past eight. */
  const update = (hour: number, month: number, x: number, z: number) => {
    const cool = month >= 9 || month < 3 ? 1 : 0.35;
    const rise = Math.min(1, Math.max(0, (hour - 3.5) / 1.5));
    const burn = Math.min(1, Math.max(0, (8.6 - hour) / 1.4));
    cover.value = cool * rise * burn;
    mesh.visible = cover.value > 0.01 && Math.hypot(x - 10_111, z + 43_017) < 9000;
  };
  return { mesh, update };
}
