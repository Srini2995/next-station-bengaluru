'use client';
import type { Route } from 'next';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { clockText, cityTime, DAY } from '@/lib/clock';
import { useWeather } from '@/components/world/weather';
import { inWords } from '@/lib/weather';
import { lines, serviceOn, startsOf, patterns, trainsAt } from '@/lib/metro';

/** What is running right now, like the display on a platform. */
export function Live() {
  const [ms, setMs] = useState<number | null>(null);
  const weather = useWeather();
  useEffect(() => {
    const tick = () => setMs(Date.now());
    tick();
    const timer = setInterval(tick, 5000);
    return () => clearInterval(timer);
  }, []);
  const t = ms === null ? null : cityTime(ms);
  const trains = t ? trainsAt(t) : [];
  let note = '';
  if (t && trains.length === 0) {
    const service = serviceOn(t);
    const first = Math.min(
      ...patterns.flatMap((_, p) => startsOf(service, p).slice(0, 1)).filter((s) => s > t.seconds),
    );
    note = Number.isFinite(first)
      ? `The metro is asleep. First train at ${clockText(first)}.`
      : `The metro is asleep until about ${clockText(5 * 3600 + DAY)}.`;
  }
  return (
    <div className="live" aria-live="off">
      <p className="live-time">
        <b>{t ? clockText(t.seconds) : '--:--'}</b> <span>in Bengaluru now</span>
      </p>
      {weather ? (
        <p>
          {Math.round(weather.temp)} °C, {inWords(weather)}
        </p>
      ) : null}
      {note ? (
        <p>{note}</p>
      ) : (
        <ul>
          {lines.map((line) => (
            <li key={line.id}>
              <i style={{ background: line.color }} />
              <span>{line.name}</span>
              <b>{t ? trains.filter((x) => x.line === line.id).length : ' '}</b>
            </li>
          ))}
        </ul>
      )}
      <p className="live-note">
        {note ? 'By the timetable.' : 'Metro trains out at this minute, by the timetable.'}{' '}
        <Link href={'/about#real' as Route}>What is real here?</Link>
      </p>
    </div>
  );
}
