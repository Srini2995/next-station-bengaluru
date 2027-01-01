import type { Shot } from '@/engine/shot';
import { Held } from '@/lib/held';

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** How far the visitor has turned the view away from the trip's own camera. */
export interface Look {
  turn: number;
  tilt: number;
  zoom: number;
}

/** Keys and controls that belong to something else on the page. */
const busy = (t: EventTarget | null) =>
  t instanceof Element &&
  t.closest('input, textarea, select, [contenteditable], .visit, dialog') !== null;

/**
 * Travelling with the keyboard: up goes forward, down goes back, left and right jump from stop to stop.
 * And looking around by dragging, without leaving the trip.
 */
export function steer(
  el: HTMLElement,
  on: {
    /** Up and down keys while a place is on show move the camera closer and further. */
    visiting: () => boolean;
    stop: (step: 1 | -1) => void;
    close: () => void;
  },
) {
  const want: Look = { turn: 0, tilt: 0, zoom: 1 };
  const look: Look = { ...want };
  const held = new Held();
  let speed = 0;
  let raf = 0;
  let last = 0;
  let top = 0;

  const still = () => {
    // The short way round, however often somebody has turned.
    look.turn = ((((look.turn + 180) % 360) + 360) % 360) - 180;
    Object.assign(want, { turn: 0, tilt: 0, zoom: 1 });
  };
  const step = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const way = Number(held.has('ArrowUp')) - Number(held.has('ArrowDown'));
    if (on.visiting()) {
      want.zoom = clamp(want.zoom * Math.exp(-way * dt * 1.4), 0.4, 4);
      speed = 0;
    } else {
      speed += (way * innerHeight * 0.85 - speed) * (1 - Math.exp(-dt * (way ? 5 : 7)));
      // Somebody used the wheel in between.
      if (Math.abs(scrollY - top) > 4) top = scrollY;
      top = clamp(top + speed * dt, 0, document.documentElement.scrollHeight - innerHeight);
      scrollTo({ top, behavior: 'instant' });
    }
    held.settle(now);
    if (held.size > 0 || Math.abs(speed) > 4) raf = requestAnimationFrame(step);
    else raf = 0;
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.type === 'keyup') {
      held.lift(e.key);
      return;
    }
    if (e.key === 'Escape') return on.close();
    if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
    if (busy(e.target) && !(on.visiting() && !(e.target as Element).closest('input'))) return;
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      held.press(e.key);
      if (!raf) {
        top = scrollY;
        last = performance.now();
        raf = requestAnimationFrame(step);
      }
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      if (!e.repeat) on.stop(e.key === 'ArrowRight' ? 1 : -1);
    } else if (e.key === '+' || e.key === '=') want.zoom = clamp(want.zoom * 0.8, 0.4, 4);
    else if (e.key === '-') want.zoom = clamp(want.zoom * 1.25, 0.4, 4);
  };
  const letGo = () => held.clear();

  // --- looking around -----------------------------------------------------------
  let from: { id: number; x: number; y: number } | null = null;
  const onDown = (e: PointerEvent) => {
    if (e.button !== 0 || !(e.target instanceof Element)) return;
    if (e.target.closest('a, button, input, .stop, .strip, .visit, .hero-side, .top')) return;
    from = { id: e.pointerId, x: e.clientX, y: e.clientY };
    el.dataset.held = '';
  };
  const onMove = (e: PointerEvent) => {
    if (from?.id !== e.pointerId) return;
    const [dx, dy] = [e.clientX - from.x, e.clientY - from.y];
    from.x = e.clientX;
    from.y = e.clientY;
    want.turn += dx * 0.22;
    if (e.pointerType === 'mouse') want.tilt = clamp(want.tilt + dy * 0.14, -12, 60);
  };
  const onUp = (e: PointerEvent) => {
    if (from?.id !== e.pointerId) return;
    from = null;
    delete el.dataset.held;
  };

  addEventListener('keydown', onKey);
  addEventListener('keyup', onKey);
  addEventListener('blur', letGo);
  el.addEventListener('pointerdown', onDown);
  addEventListener('pointermove', onMove);
  addEventListener('pointerup', onUp);
  addEventListener('pointercancel', onUp);
  return {
    /** Back to the trip's own view. */
    still,
    /** The camera of the trip, turned the way the visitor looks. */
    bend(s: Shot, dt: number): Shot {
      const k = 1 - Math.exp(-dt * 8);
      look.turn += (want.turn - look.turn) * k;
      look.tilt += (want.tilt - look.tilt) * k;
      look.zoom += (want.zoom - look.zoom) * k;
      return {
        ...s,
        turn: s.turn + look.turn,
        tilt: clamp(s.tilt + look.tilt, 3, 85),
        distance: clamp(s.distance * look.zoom, 9, 30_000),
      };
    },
    off() {
      cancelAnimationFrame(raf);
      removeEventListener('keydown', onKey);
      removeEventListener('keyup', onKey);
      removeEventListener('blur', letGo);
      el.removeEventListener('pointerdown', onDown);
      removeEventListener('pointermove', onMove);
      removeEventListener('pointerup', onUp);
      removeEventListener('pointercancel', onUp);
      delete el.dataset.held;
    },
  };
}
