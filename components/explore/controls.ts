import type { City } from '@/engine/city';
import type { Shot } from '@/engine/shot';
import { Held } from '@/lib/held';

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** Keeps the camera over the part of the world that exists, and never under the ground. */
export function keep(s: Shot): Shot {
  const distance = clamp(s.distance, 45, 34_000);
  // From far away a flat angle would show the edge of the map.
  const least = clamp(4 + (distance - 2500) / 420, 4, 50);
  return {
    x: clamp(s.x, -21_000, 23_000),
    z: clamp(s.z, -46_500, 21_500),
    up: clamp(s.up, 0, 60),
    distance,
    turn: s.turn,
    tilt: clamp(s.tilt, least, 88),
  };
}

/**
 * Moves the camera like a map: drag to move, right-drag or two fingers to turn,
 * wheel or pinch to come closer. During a ride, dragging looks around instead.
 * The up key always goes forward. In a car, an auto or on foot the arrow keys drive.
 */
export function attachControls(
  el: HTMLElement,
  city: City,
  onTap: (x: number, y: number) => void,
  onMove: () => void,
) {
  const fingers = new Map<number, { x: number; y: number }>();
  let moved = 0;
  let down = 0;
  let turning = false;
  const held = new Held();
  let raf = 0;
  let last = 0;

  const set = (change: Partial<Shot>, hard = false) => {
    city.setShot(keep({ ...city.shot, ...change }), hard);
    onMove();
  };
  const pan = (dx: number, dy: number) => {
    const s = city.shot;
    const h = el.clientHeight;
    const perPixel = (2 * s.distance * Math.tan((city.stage.camera.fov * Math.PI) / 360)) / h;
    const a = (s.turn * Math.PI) / 180;
    const forward = (dy * perPixel) / Math.max(0.28, Math.sin((s.tilt * Math.PI) / 180));
    const side = -dx * perPixel;
    set({
      x: s.x + Math.cos(a) * side + Math.sin(a) * forward,
      z: s.z + Math.sin(a) * side - Math.cos(a) * forward,
      up: s.up * 0.94,
    });
  };
  const turn = (dx: number, dy: number) => {
    const s = city.shot;
    if (city.riding) {
      city.glance.turn += dx * 0.24;
      city.glance.tilt = clamp(city.glance.tilt + dy * 0.16, -14, 62);
      onMove();
    } else set({ turn: s.turn + dx * 0.24, tilt: s.tilt + dy * 0.18 });
  };
  const zoom = (k: number, px?: number, py?: number) => {
    if (city.riding) {
      city.glance.zoom = clamp(city.glance.zoom * k, 0.5, 7);
      onMove();
      return;
    }
    const s = city.shot;
    const to = keep({ ...s, distance: s.distance * k });
    const real = to.distance / s.distance;
    const ground = px !== undefined && py !== undefined ? city.groundAt(px, py) : null;
    // Come closer to what is under the pointer.
    const pull =
      ground && Math.hypot(ground.x - s.x, ground.z - s.z) < s.distance * 2.5 ? 1 - real : 0;
    set({
      distance: to.distance,
      tilt: to.tilt,
      x: s.x + (ground ? (ground.x - s.x) * pull : 0),
      z: s.z + (ground ? (ground.z - s.z) * pull : 0),
    });
  };

  const at = (e: PointerEvent | WheelEvent | MouseEvent) => {
    const r = el.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const onDown = (e: PointerEvent) => {
    el.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, at(e));
    moved = fingers.size > 1 ? 99 : 0;
    down = performance.now();
    turning = e.button === 2 || e.ctrlKey || e.shiftKey || e.metaKey;
    el.dataset.held = '';
  };
  const onPointer = (e: PointerEvent) => {
    const before = fingers.get(e.pointerId);
    if (!before) return;
    const now = at(e);
    if (fingers.size === 1) {
      const [dx, dy] = [now.x - before.x, now.y - before.y];
      moved += Math.abs(dx) + Math.abs(dy);
      if (moved > 5) {
        if (turning || city.riding) turn(dx, dy);
        else pan(dx, dy);
      }
    } else {
      const other = [...fingers].find(([id]) => id !== e.pointerId)![1];
      const gap = (p: { x: number; y: number }) => Math.hypot(p.x - other.x, p.y - other.y) || 1;
      const angle = (p: { x: number; y: number }) => Math.atan2(p.y - other.y, p.x - other.x);
      zoom(gap(before) / gap(now));
      let spin = ((angle(now) - angle(before)) * 180) / Math.PI;
      if (spin > 180) spin -= 360;
      if (spin < -180) spin += 360;
      const [dx, dy] = [(now.x - before.x) / 2, (now.y - before.y) / 2];
      if (city.riding) turn(dx, dy);
      else {
        set({ turn: city.shot.turn - spin });
        // Two fingers moving up or down together tip the view.
        if (Math.abs(dy) > Math.abs(dx) * 1.5 && Math.abs(gap(before) - gap(now)) < 2)
          set({ tilt: city.shot.tilt + dy * 0.3 });
        else pan(dx, dy);
      }
    }
    fingers.set(e.pointerId, now);
  };
  const onUp = (e: PointerEvent) => {
    if (!fingers.delete(e.pointerId)) return;
    if (fingers.size === 0) delete el.dataset.held;
    if (e.type === 'pointerup' && moved < 6 && performance.now() - down < 450) {
      const p = at(e);
      onTap(p.x, p.y);
    }
  };
  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    const p = at(e);
    const step = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
    zoom(Math.exp(clamp(step, -160, 160) * (e.ctrlKey ? 0.01 : 0.0016)), p.x, p.y);
  };
  const onMenu = (e: Event) => e.preventDefault();

  // Keys held down move steadily, at a speed that fits the height.
  const step = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const has = (...k: string[]) => k.some((x) => held.has(x));
    const v = 620 * dt;
    const [x, y] = [
      Number(has('ArrowRight', 'd')) - Number(has('ArrowLeft', 'a')),
      Number(has('ArrowDown', 's')) - Number(has('ArrowUp', 'w')),
    ];
    if (city.drives) city.press(-y, x);
    else if (x || y) {
      if (city.riding) turn(x * v * 0.5, y * v * 0.3);
      else pan(-x * v, -y * v);
    }
    const r = Number(has('e')) - Number(has('q'));
    if (r) turn(r * v * 0.5, 0);
    const t = Number(has('r')) - Number(has('f'));
    if (t) turn(0, t * v * 0.35);
    const z = Number(has('-', '_')) - Number(has('=', '+'));
    if (z) zoom(Math.exp(z * dt * 1.5));
    held.settle(now);
    if (held.size > 0) raf = requestAnimationFrame(step);
    else {
      raf = 0;
      if (city.drives) city.press(0, 0);
    }
  };
  const KEYS = new Set([
    'ArrowRight',
    'ArrowLeft',
    'ArrowUp',
    'ArrowDown',
    'w',
    'a',
    's',
    'd',
    'q',
    'e',
    'r',
    'f',
    '-',
    '_',
    '=',
    '+',
  ]);
  /** Keys work anywhere on the page, except where someone types or moves a slider. */
  const typing = (t: EventTarget | null) =>
    t instanceof Element && t.closest('input, textarea, select, [contenteditable]') !== null;
  const onKey = (e: KeyboardEvent) => {
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (e.type === 'keyup') return held.lift(key);
    if (typing(e.target)) return;
    if (e.ctrlKey || e.metaKey || e.altKey || !KEYS.has(key)) return;
    e.preventDefault();
    held.press(key);
    if (!raf) {
      last = performance.now();
      raf = requestAnimationFrame(step);
    }
  };
  const letGo = () => {
    held.clear();
    if (city.drives) city.press(0, 0);
  };

  el.addEventListener('pointerdown', onDown);
  el.addEventListener('pointermove', onPointer);
  el.addEventListener('pointerup', onUp);
  el.addEventListener('pointercancel', onUp);
  el.addEventListener('wheel', onWheel, { passive: false });
  el.addEventListener('contextmenu', onMenu);
  addEventListener('keydown', onKey);
  addEventListener('keyup', onKey);
  addEventListener('blur', letGo);
  return {
    zoom,
    turn,
    off() {
      cancelAnimationFrame(raf);
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointermove', onPointer);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointercancel', onUp);
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('contextmenu', onMenu);
      removeEventListener('keydown', onKey);
      removeEventListener('keyup', onKey);
      removeEventListener('blur', letGo);
    },
  };
}
