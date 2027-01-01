'use client';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import type { City, FrameState } from '@/engine/city';

/** `off` means this browser can't draw it, or the visitor chose not to load it. The pictures stay. */
export type Status = 'waiting' | 'loading' | 'ready' | 'off';
type OnFrame = (state: FrameState, city: City) => void;

let status: Status = 'waiting';
let city: City | null = null;
const watchers = new Set<() => void>();
const frames = new Set<OnFrame>();
const viewers = new Set<symbol>();

const tell = () => {
  for (const w of watchers) w();
};

const set = (next: Status) => {
  status = next;
  document.documentElement.dataset.city = next;
  tell();
};

/** Draw only while some page shows the city. */
const rest = () => {
  if (city) city.paused = viewers.size === 0 || document.hidden;
  document.documentElement.toggleAttribute('data-city-shown', viewers.size > 0);
};

export function able() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return Boolean(gl);
  } catch {
    return false;
  }
}

export const world = {
  get city() {
    return city;
  },
  get status() {
    return status;
  },
  subscribe(fn: () => void) {
    watchers.add(fn);
    return () => void watchers.delete(fn);
  },
  onFrame(fn: OnFrame) {
    frames.add(fn);
    return () => void frames.delete(fn);
  },
  /** One 3D city for the whole visit: it stays when the page changes. */
  async wake(canvas: HTMLCanvasElement) {
    if (city || status === 'loading') return;
    if (!able()) return set('off');
    set('loading');
    try {
      const { City: Engine } = await import('@/engine/city');
      const made = new Engine(canvas);
      made.onLost = () => {
        city = null;
        set('off');
      };
      await made.start();
      city = made;
      made.onFrame = (state) => {
        for (const f of frames) f(state, made);
      };
      rest();
      set('ready');
    } catch (error) {
      set('off');
      // oxlint-disable-next-line no-console
      if (process.env.NODE_ENV === 'development') console.error(error);
    }
  },
  decline: () => set('off'),
  show() {
    const key = Symbol('view');
    viewers.add(key);
    rest();
    return () => {
      viewers.delete(key);
      rest();
    };
  },
  rest,
};

export const useStatus = () =>
  useSyncExternalStore(
    world.subscribe,
    () => status,
    () => 'waiting' as Status,
  );

/** Calls back on every drawn frame, without drawing React again. */
export function useFrame(fn: OnFrame) {
  const latest = useRef(fn);
  useEffect(() => {
    latest.current = fn;
  });
  useEffect(() => world.onFrame((s, c) => latest.current(s, c)), []);
}

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
