import { BackSide, Mesh, ShaderMaterial, SphereGeometry } from 'three';
import { env, LIGHT } from './env';

/** The air above: the sun's glow, thin high cloud, and the brighter stars. */
export function makeSky() {
  const material = new ShaderMaterial({
    uniforms: env,
    side: BackSide,
    depthWrite: false,
    depthTest: false,
    vertexShader: /* glsl */ `
      varying vec3 vD;
      void main() {
        vD = position;
        vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.);
        gl_Position = p.xyww;
      }`,
    fragmentShader: /* glsl */ `
      ${LIGHT}
      varying vec3 vD;
      float fbm(vec2 p) { return noise2(p) * .5 + noise2(p * 2.1 + 3.) * .27 + noise2(p * 4.3 + 9.) * .15 + noise2(p * 8.9) * .08; }
      void main() {
        vec3 d = normalize(vD);
        float up = max(d.y, 0.);
        float s = max(dot(d, uSun), 0.);
        vec3 c = mix(uHaze, uZenith, pow(smoothstep(-.03, .52, d.y), .72));
        float day = 1. - uNight;
        c = mix(c, uGlow, (pow(s, 5.) * .55 + pow(s, 60.) * .5) * day * (1. - up * .35));
        c += uSunCol * smoothstep(.99988, .99996, s) * 6. * day;
        // The moon.
        c += vec3(.9, .93, 1.) * smoothstep(.99990, .99994, s) * uNight * 1.4 + vec3(.1, .13, .2) * pow(s, 90.) * uNight;
        if (d.y > .01) {
          vec2 p = d.xz / (d.y + .12) * 1.15 + uTime * .0016;
          float k = smoothstep(.54 - .44 * uCloud, .84 - .30 * uCloud, fbm(p)) * smoothstep(.01, .22, d.y) * mix(.55, .94, uCloud);
          vec3 cloud = mix(uHaze * 1.06, uGlow * 1.12, pow(s, 2.) * .7 + .2) + uSunCol * .05;
          cloud *= mix(1., .9 + .34 * noise2(p * 3.1 + 5.), uCloud);
          c = mix(c, cloud, k * mix(.16, 1., day));
          vec2 g = d.xz / (1. + d.y) * 190.;
          float star = hash2(floor(g));
          float dotty = smoothstep(.34, .0, length(fract(g) - .5)) * step(.991, star);
          c += vec3(.8, .87, 1.) * dotty * smoothstep(.7, 1., uNight) * smoothstep(.06, .4, d.y) * (.4 + .6 * hash1(star * 91.)) * (1. - k);
        }
        gl_FragColor = vec4(c, 1.);
      }`,
  });
  const mesh = new Mesh(new SphereGeometry(1, 48, 24), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return mesh;
}
