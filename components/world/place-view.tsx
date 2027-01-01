'use client';
import { useEffect, useRef, useState } from 'react';
import type { Shot } from '@/engine/shot';
import { clockText } from '@/lib/clock';
import { sunAt } from '@/lib/sun';
import { lightHour } from '@/lib/view';
import { Labels, type Label } from './labels';
import { calm, useFrame, useStatus, world } from './store';

type When = 'now' | 'day' | 'night';

const EVENING = 19.75 * 3600;

/** The top of a page about one place: the 3D city, looking at it, by day or by night. */
export function PlaceView({ shot, pin }: { shot: Shot; pin?: Label }) {
  const box = useRef<HTMLDivElement>(null);
  const status = useStatus();
  const [seen, setSeen] = useState<{ text: string; when: When } | null>(null);

  // Draw only while the top of the page is on screen.
  useEffect(() => {
    let hide: (() => void) | null = null;
    const watch = new IntersectionObserver(([e]) => {
      if (e!.isIntersecting && !hide) hide = world.show();
      else if (!e!.isIntersecting && hide) {
        hide();
        hide = null;
      }
    });
    watch.observe(box.current!);
    return () => {
      watch.disconnect();
      hide?.();
    };
  }, []);

  useEffect(() => {
    const city = world.city;
    if (status !== 'ready' || !city) return;
    const tall = innerWidth < innerHeight;
    const to = { ...shot, distance: shot.distance * (tall ? 1.4 : 1) };
    city.leave();
    city.setRate(1);
    city.shift.x = 0;
    city.shift.y = 0.1;
    city.spin = calm() ? 0 : 0.7;
    city.clear = true;
    const dark = sunAt(Date.now()).altitude < 4;
    city.setTime(dark ? lightHour(shot.turn) * 3600 : null);
    const far = Math.hypot(city.shot.x - to.x, city.shot.z - to.z) > 30_000;
    if (calm() || far || performance.now() < 12_000) city.setShot(to, true);
    else city.fly(to);
    return () => {
      city.setTime(null);
      city.shift.y = 0;
      city.spin = 0;
      city.clear = false;
    };
  }, [status, shot]);

  const beat = useRef(0);
  useFrame((s) => {
    if (performance.now() - beat.current < 1000) return;
    beat.current = performance.now();
    const live = Math.abs(s.ms - Date.now()) < 90_000;
    setSeen({
      text: clockText(s.time.seconds),
      when: live ? 'now' : s.time.seconds > 18.5 * 3600 ? 'night' : 'day',
    });
  });

  const choose = (w: When) => {
    beat.current = 0;
    world.city?.setTime(w === 'now' ? null : w === 'day' ? lightHour(shot.turn) * 3600 : EVENING);
  };
  return (
    <div ref={box} className="look">
      {status === 'ready' && pin ? <Labels items={[pin]} /> : null}
      {status === 'ready' && seen ? (
        <div className="look-time">
          <span>{seen.text}</span>
          <div role="group" aria-label="Time of day in the picture" className="seg">
            {(['now', 'day', 'night'] as const).map((w) => (
              <button
                key={w}
                type="button"
                aria-pressed={seen.when === w}
                onClick={() => choose(w)}
              >
                {w === 'now' ? 'Now' : w === 'day' ? 'Day' : 'Night'}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
