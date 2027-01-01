import {
  DepthTexture,
  type Material,
  type Mesh,
  NearestFilter,
  type Object3D,
  OrthographicCamera,
  type Scene,
  UnsignedIntType,
  Vector3,
  WebGLRenderTarget,
  type WebGLRenderer,
} from 'three';
import { env } from './env';

/** Meshes say which material draws their shadow in `userData.shadow`. */
export interface Casting {
  shadow?: Material;
}

/** One shadow map that follows the camera. It is redrawn only when something has moved enough to matter. */
export class Shadows {
  private readonly camera = new OrthographicCamera();
  private target: WebGLRenderTarget | null = null;
  private readonly centre = new Vector3(Infinity, 0, 0);
  private size = 0;
  private readonly sun = new Vector3();

  resize(size: number) {
    if (size === this.size) return;
    this.size = size;
    this.target?.dispose();
    this.target = null;
    env.uShadowOn.value = 0;
    if (size === 0) return;
    this.target = new WebGLRenderTarget(size, size);
    const depth = new DepthTexture(size, size, UnsignedIntType);
    depth.magFilter = NearestFilter;
    depth.minFilter = NearestFilter;
    this.target.depthTexture = depth;
    env.uShadow.value = depth;
    env.uShadowSize.value = size;
  }

  render(renderer: WebGLRenderer, scene: Scene, at: Vector3, radius: number) {
    if (!this.target) return;
    const c = this.camera;
    this.sun.copy(env.uSun.value);
    c.left = -radius;
    c.right = radius;
    c.top = radius;
    c.bottom = -radius;
    c.near = 1;
    c.far = radius * 6 + 600;
    c.position.copy(at).addScaledVector(this.sun, radius * 3 + 300);
    c.up.set(0, Math.abs(this.sun.y) > 0.98 ? 0 : 1, Math.abs(this.sun.y) > 0.98 ? 1 : 0);
    c.lookAt(at);
    c.updateMatrixWorld();
    c.updateProjectionMatrix();
    // Move in whole pixels, so that edges don't crawl.
    const step = (radius * 2) / this.size;
    this.centre.copy(at).applyMatrix4(c.matrixWorldInverse);
    const world = new Vector3(0, 0, 0).applyMatrix4(c.matrixWorldInverse);
    const [dx, dy] = [
      world.x - Math.round(world.x / step) * step,
      world.y - Math.round(world.y / step) * step,
    ];
    c.position.add(
      new Vector3(dx, dy, 0).transformDirection(c.matrixWorld).multiplyScalar(Math.hypot(dx, dy)),
    );
    c.updateMatrixWorld();

    const swapped: [Mesh, Material | Material[]][] = [];
    const hidden: Object3D[] = [];
    scene.traverseVisible((o) => {
      if (!('isMesh' in o)) return;
      const mesh = o as Mesh;
      const shadow = (mesh.userData as Casting).shadow;
      if (shadow) {
        swapped.push([mesh, mesh.material]);
        mesh.material = shadow;
      } else hidden.push(mesh);
    });
    for (const o of hidden) o.visible = false;
    const before = renderer.getRenderTarget();
    renderer.setRenderTarget(this.target);
    renderer.clear();
    renderer.render(scene, c);
    renderer.setRenderTarget(before);
    for (const o of hidden) o.visible = true;
    for (const [mesh, material] of swapped) mesh.material = material;
    env.uShadowM.value
      .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(c.projectionMatrix)
      .multiply(c.matrixWorldInverse);
    env.uShadowOn.value = 1;
  }

  dispose() {
    this.target?.dispose();
  }
}
