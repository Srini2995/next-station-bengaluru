'use client';
import { useRef } from 'react';
import { useFrame } from './store';

export interface Label {
  id: string;
  x: number;
  z: number;
  /** Metres above the ground. */
  up: number;
  name: string;
  kn?: string;
  /** Shown only when the camera is closer than this, in metres. */
  within?: number;
  /** Higher ones win when two would overlap. */
  weight?: number;
  /** A colour for the dot: the line of a station. */
  colour?: string;
  kind?: 'place' | 'station' | 'plain';
}

/** Name boards that stay on their places while the camera moves. They hide when they would overlap. */
export function Labels({
  items,
  onPick,
  picked,
}: {
  items: readonly Label[];
  onPick?: (id: string) => void;
  picked?: string | null;
}) {
  const box = useRef<HTMLDivElement>(null);
  const turn = useRef({ last: 0, shown: new Set<string>() });
  useFrame((_, city) => {
    const el = box.current;
    if (!el) return;
    const now = performance.now();
    const t = turn.current;
    const at = items.map((item) => ({ item, p: city.project(item.x, item.up, item.z) }));
    // Which ones to show is worked out a few times a second. Where they are, every frame.
    if (now - t.last > 220) {
      t.last = now;
      const [w, h] = [el.clientWidth, el.clientHeight];
      // Near the ground only close names make sense. From high up you see further.
      const sight = Math.max(2200, city.height * 9);
      const taken: [number, number, number][] = [];
      const next = new Set<string>();
      const ranked = at
        .filter(
          ({ item, p }) =>
            p &&
            p.x > -40 &&
            p.x < w + 40 &&
            p.y > 40 &&
            p.y < h &&
            (item.id === picked ||
              p.far < Math.min(item.within ?? Infinity, item.within ? sight : Infinity)),
        )
        .toSorted(
          (a, b) =>
            Number(b.item.id === picked) - Number(a.item.id === picked) ||
            (b.item.weight ?? 0) -
              (a.item.weight ?? 0) +
              (Number(t.shown.has(b.item.id)) - Number(t.shown.has(a.item.id))) * 0.5 ||
            a.p!.far - b.p!.far,
        );
      for (const { item, p } of ranked) {
        const half = 20 + item.name.length * 4;
        if (taken.some(([x, y, r]) => Math.abs(x - p!.x) < r + half && Math.abs(y - p!.y) < 42))
          continue;
        taken.push([p!.x, p!.y, half]);
        next.add(item.id);
        if (next.size > 26) break;
      }
      t.shown = next;
    }
    for (const [i, { item, p }] of at.entries()) {
      const tag = el.children[i] as HTMLElement | undefined;
      if (!tag) continue;
      const on = p !== null && t.shown.has(item.id);
      if (on) tag.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0)`;
      if (tag.hasAttribute('data-on') !== on) {
        tag.toggleAttribute('data-on', on);
        tag.toggleAttribute('inert', !on);
      }
    }
  });
  return (
    <div ref={box} className="labels" aria-hidden={onPick ? undefined : true}>
      {items.map((item) => {
        const inside = (
          <>
            <span className="label-board">
              {item.kn ? <span lang="kn">{item.kn}</span> : null}
              <span>{item.name}</span>
            </span>
            <span
              className="label-pin"
              style={item.colour ? { background: item.colour } : undefined}
            />
          </>
        );
        return onPick ? (
          <button
            key={item.id}
            type="button"
            className="label"
            data-kind={item.kind ?? 'place'}
            data-picked={picked === item.id || undefined}
            inert
            onClick={() => onPick(item.id)}
          >
            {inside}
          </button>
        ) : (
          <div key={item.id} className="label" data-kind={item.kind ?? 'plain'} inert>
            {inside}
          </div>
        );
      })}
    </div>
  );
}
