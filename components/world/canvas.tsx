'use client';
import { useEffect, useRef } from 'react';
import { world } from './store';

/** The city behind every page. It loads after the page itself, and only where it is seen. */
export function CityCanvas() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = canvas.current!;
    const saving = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
      ?.saveData;
    let timer = 0;
    const begin = () => {
      if (
        saving ||
        world.status !== 'waiting' ||
        !document.documentElement.hasAttribute('data-city-shown')
      )
        return;
      // Give the text and the first picture the line to themselves.
      const run = () => void world.wake(el);
      timer = window.setTimeout(
        () =>
          'requestIdleCallback' in window ? requestIdleCallback(run, { timeout: 900 }) : run(),
        250,
      );
    };
    if (document.readyState === 'complete') begin();
    else addEventListener('load', begin, { once: true });
    const seen = new MutationObserver(begin);
    seen.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-city-shown'],
    });
    const size = new ResizeObserver(() => world.city?.resize());
    size.observe(el);
    const asked = () => void world.wake(el);
    addEventListener('city:load', asked);
    document.addEventListener('visibilitychange', world.rest);
    return () => {
      clearTimeout(timer);
      removeEventListener('load', begin);
      removeEventListener('city:load', asked);
      document.removeEventListener('visibilitychange', world.rest);
      seen.disconnect();
      size.disconnect();
    };
  }, []);
  return <canvas ref={canvas} className="city" aria-hidden="true" tabIndex={-1} />;
}
