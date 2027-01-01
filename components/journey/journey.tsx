'use client';
import type { Route } from 'next';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Board } from '@/components/ui/board';
import { Photo } from '@/components/ui/photo';
import { Labels, type Label } from '@/components/world/labels';
import { calm, useStatus, world } from '@/components/world/store';
import { scenes, type SceneId } from '@/content/journey';
import { flight } from '@/engine/shot';
import { cityTime, clockText } from '@/lib/clock';
import { lineById } from '@/lib/metro';
import { Live } from './live';
import type { Spot } from './tour';

const ids: readonly SceneId[] = ['arrival', ...scenes.map((s) => s.id)];
const clamp = (v: number) => Math.min(1, Math.max(0, v));

/** Names that appear in the picture while a scene is on. */
const labels: Partial<Record<SceneId, Label[]>> = {
  nandi: [
    { id: 'yoga', x: 10_111, z: -43_017, up: 16, name: 'Yoga Nandeeshwara', kn: 'ಯೋಗ ನಂದೀಶ್ವರ' },
  ],
  lalbagh: [
    { id: 't1', x: -141, z: 3441, up: 12, name: 'Lalbagh', kn: 'ಲಾಲ್‌ಬಾಗ್' },
    { id: 't2', x: 3299, z: -10, up: 12, name: 'Halasuru', kn: 'ಹಲಸೂರು' },
    { id: 't3', x: -894, z: -3622, up: 12, name: 'Mekhri Circle', kn: 'ಮೇಖ್ರಿ ವೃತ್ತ' },
    { id: 't4', x: -2961, z: 3513, up: 12, name: 'Kempambudhi', kn: 'ಕೆಂಪಾಂಬುಧಿ' },
  ],
  lakes: [{ id: 'halasuru', x: 3102, z: -299, up: 4, name: 'Halasuru Lake', kn: 'ಹಲಸೂರು ಕೆರೆ' }],
  night: [{ id: 'vs2', x: 1, z: -1, up: 54, name: 'Vidhana Soudha', kn: 'ವಿಧಾನಸೌಧ' }],
};

export function Journey() {
  const root = useRef<HTMLDivElement>(null);
  const clock = useRef<HTMLSpanElement>(null);
  const status = useStatus();
  const [now, setNow] = useState(0);
  const onNow = useRef(0);

  useEffect(() => world.show(), []);

  // The strip map follows the scroll even when the 3D city is off.
  useEffect(() => {
    const sections = [...root.current!.querySelectorAll<HTMLElement>('[data-scene]')];
    const read = () => {
      const line = innerHeight * 0.72;
      let i = 0;
      for (const [k, s] of sections.entries()) if (s.getBoundingClientRect().top < line) i = k;
      if (i !== onNow.current) {
        onNow.current = i;
        setNow(i);
      }
    };
    read();
    addEventListener('scroll', read, { passive: true });
    return () => removeEventListener('scroll', read);
  }, []);

  useEffect(() => {
    const city = world.city;
    if (status !== 'ready' || !city) return;
    const sections = [...root.current!.querySelectorAll<HTMLElement>('[data-scene]')];
    let edges: [top: number, bottom: number][] = [];
    let stop = false;
    let small = false;
    const measure = () => {
      edges = sections.map((s) => {
        const r = s.getBoundingClientRect();
        return [r.top + scrollY, r.bottom + scrollY];
      });
      small = innerWidth < 900;
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(document.body);
    const still = calm();

    void import('./tour').then(({ makeTour }) => {
      if (stop) return;
      const tour = makeTour(city, innerWidth < innerHeight);
      const spotAt = (y: number): Spot => {
        const line = y + innerHeight * 0.72;
        for (let i = 0; i < edges.length; i += 1) {
          const [top, bottom] = edges[i]!;
          if (line < bottom || i === edges.length - 1)
            return { i, t: clamp((line - top) / (bottom - top)), way: 0 };
          const next = edges[i + 1]!;
          if (line < next[0]) return { i, t: 1, way: clamp((line - bottom) / (next[0] - bottom)) };
        }
        return { i: 0, t: 0, way: 0 };
      };
      let y = scrollY;
      let jump: { from: typeof city.shot; seconds: number; at: number } | null = null;
      let seconds = cityTime(Date.now()).seconds;
      let ahead = -1;
      let shown = '';
      city.leave();
      city.setTime(null);
      city.director = (dt) => {
        const live = cityTime(Date.now()).seconds;
        const goal = scrollY;
        if (Math.abs(goal - y) > innerHeight * 2.6) {
          // A tap on the strip map: fly straight there, without all the stops on the way.
          jump = { from: { ...city.shot }, seconds, at: performance.now() };
          y = goal;
        } else y += (goal - y) * (1 - Math.exp(-dt * 6.5));
        let spot = spotAt(y);
        if (still)
          spot = {
            i: spot.way > 0.5 ? Math.min(ids.length - 1, spot.i + 1) : spot.i,
            t: Math.round(spot.t * 2) / 2,
            way: 0,
          };
        const led = tour.at(spot, live);
        // Room for the big name at the top of the first screen, and for the cards after it.
        const first = spot.i === 0 ? 1 - spot.way : 0;
        led.shift = small
          ? { x: 0, y: 0.13 - first * 0.2 }
          : { x: 0.13 * (1 - first), y: -0.2 * first };
        if (jump && !still) {
          const k = clamp((performance.now() - jump.at) / 2600);
          led.shot = flight(jump.from, led.shot, k);
          led.seconds = jump.seconds + (led.seconds - jump.seconds) * k;
          if (k >= 1) jump = null;
        }
        seconds = led.seconds;
        const coming = Math.min(
          tour.scenes.length - 1,
          spot.i + (spot.t > 0.35 || spot.way > 0 ? 1 : 0),
        );
        if (coming !== ahead) {
          ahead = coming;
          city.expect(tour.scenes[coming]!.at);
          if (coming >= 7) void city.wakeBuses();
        }
        const text = clockText(seconds);
        if (text !== shown && clock.current) {
          shown = text;
          clock.current.textContent = text;
        }
        return led;
      };
    });
    return () => {
      stop = true;
      watch.disconnect();
      city.director = null;
      city.setPuppet(null);
      city.expect(null);
      city.shift.x = 0;
      city.shift.y = 0;
      city.setTime(null);
      if (city.buses) city.buses.show = 0;
    };
  }, [status]);

  return (
    <div ref={root} className="journey">
      {labels[ids[now]!] ? <Labels key={now} items={labels[ids[now]!]!} /> : null}

      <section id="arrival" data-scene className="hero">
        <h1>
          <span className="hero-small">
            <span lang="kn">ಮುಂದಿನ ನಿಲ್ದಾಣ</span> <span>Next station</span>
          </span>{' '}
          <span lang="kn">ಬೆಂಗಳೂರು</span> <span>Bengaluru</span>
        </h1>
        <div className="hero-side">
          <Live />
          <p>
            A day in the city, from sunrise over the hills to the last lights. Scroll to travel, or
            take the map and go where you like.
          </p>
          <p className="hero-do">
            <a className="button" href="#nandi">
              Start the day
            </a>
            <Link className="button" data-quiet href="/explore">
              Open the map
            </Link>
          </p>
        </div>
      </section>

      {scenes.map((scene) => (
        <section key={scene.id} id={scene.id} data-scene className="scene" aria-label={scene.stop}>
          {scene.cards.map((card) => (
            <div key={card.name} className="leg">
              <article className="stop">
                <Board
                  as="h2"
                  kn={card.kn}
                  name={card.name}
                  colour={card.line ? lineById.get(card.line)!.color : undefined}
                />
                <div className="stop-body">
                  {card.photo ? (
                    <Photo
                      id={card.photo}
                      alt={card.alt ?? ''}
                      sizes="(max-width: 46rem) 92vw, 26rem"
                    />
                  ) : null}
                  <p>{card.text}</p>
                  {card.more ? (
                    <p>
                      <Link href={card.more.href as Route}>{card.more.text}</Link>
                    </p>
                  ) : (
                    <p className="stop-do">
                      <Link className="button" href="/explore">
                        Open the map
                      </Link>
                      <Link href="/places">See all 60 places</Link>
                      <Link href="/metro">See all 88 stations</Link>
                    </p>
                  )}
                </div>
              </article>
            </div>
          ))}
        </section>
      ))}

      <nav className="strip" aria-label="Stops on this journey" data-at={now}>
        <p className="strip-clock">
          <span ref={clock} suppressHydrationWarning>
            {''}
          </span>
        </p>
        <ol>
          {scenes.map((scene, i) => (
            <li
              key={scene.id}
              data-by={scene.by}
              data-state={
                i + 1 < now ? 'past' : i + 1 === now ? 'here' : i + 1 === now + 1 ? 'next' : 'later'
              }
            >
              <a href={`#${scene.id}`} aria-current={i + 1 === now ? 'step' : undefined}>
                <span>{scene.stop}</span>
              </a>
            </li>
          ))}
        </ol>
      </nav>
    </div>
  );
}
