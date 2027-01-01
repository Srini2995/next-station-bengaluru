'use client';
import { useEffect, useSyncExternalStore } from 'react';
import { readWeather, WEATHER_URL, type Weather } from '@/lib/weather';
import { world } from './store';

const QUARTER = 15 * 60_000;

let weather: Weather | null = null;
let asked = 0;
const watchers = new Set<() => void>();

const give = () => {
  if (world.city) world.city.weather = weather;
};

/** Asks once in a quarter of an hour. When the service doesn't answer, the site simply says nothing. */
async function ask() {
  if (Date.now() - asked < QUARTER) return;
  asked = Date.now();
  try {
    const response = await fetch(WEATHER_URL, { signal: AbortSignal.timeout(8000) });
    if (!response.ok) return;
    weather = readWeather(await response.json());
    give();
    for (const w of watchers) w();
  } catch {
    // No weather, then.
  }
}

/** The weather in Bengaluru now, or null. It also reaches the sky of the 3D city. */
export function useWeather() {
  useEffect(() => {
    void ask();
    const timer = setInterval(() => void ask(), QUARTER);
    const off = world.subscribe(give);
    return () => {
      clearInterval(timer);
      off();
    };
  }, []);
  return useSyncExternalStore(
    (fn) => {
      watchers.add(fn);
      return () => void watchers.delete(fn);
    },
    () => weather,
    () => null,
  );
}
