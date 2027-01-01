'use client';
import { useEffect, useState } from 'react';
import { cityTime, clockText, DAY } from '@/lib/clock';
import {
  departuresFrom,
  lineById,
  serviceOn,
  stationById,
  type Departure,
  type LineId,
} from '@/lib/metro';

const dayNames = {
  weekday: 'the weekday timetable',
  monday: 'the Monday timetable',
  holiday: 'the holiday timetable',
  sunday: 'the Sunday timetable',
} as const;

interface Side {
  line: LineId;
  name: string;
  trains: { time: number; to: string }[];
}

/** Trains sorted by platform: one for each direction of each line. */
function platforms(list: readonly Departure[], station: string): Side[] {
  const out = new Map<string, Side>();
  for (const d of list) {
    const line = lineById.get(d.line)!;
    const forward = line.stations.indexOf(d.to) > line.stations.indexOf(station);
    const key = `${d.line}-${forward}`;
    const end = stationById.get(forward ? line.stations.at(-1)! : line.stations[0]!)!;
    if (!out.has(key)) out.set(key, { line: d.line, name: end.name, trains: [] });
    out.get(key)!.trains.push({ time: d.time, to: stationById.get(d.to)!.name });
  }
  return [...out.values()];
}

/** The next trains from a platform, like the screen that hangs above it. */
export function NextTrains({ station }: { station: string }) {
  const [ms, setMs] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setMs(Date.now());
    tick();
    const timer = setInterval(tick, 5000);
    return () => clearInterval(timer);
  }, []);
  const t = ms === null ? null : cityTime(ms);
  const service = t ? serviceOn(t) : null;
  const list = service ? departuresFrom(station, service) : [];
  const sides = platforms(list, station);

  if (!t || !service) return <div className="screen" data-empty aria-hidden="true" />;
  const now =
    t.seconds < 2 * 3600 && list.some((d) => d.time >= t.seconds + DAY)
      ? t.seconds + DAY
      : t.seconds;
  return (
    <div className="screen">
      {sides.map((side) => {
        const next = side.trains.filter((x) => x.time > now).slice(0, 3);
        return (
          <section
            key={side.line + side.name}
            style={{ '--c': lineById.get(side.line)!.color } as React.CSSProperties}
          >
            <h3>Towards {side.name}</h3>
            {next.length > 0 ? (
              <ol>
                {next.map((x) => (
                  <li key={x.time}>
                    <span>{x.to}</span>
                    <b>
                      {x.time - now < 45
                        ? 'now'
                        : x.time - now < 3600
                          ? `${Math.round((x.time - now) / 60)} min`
                          : clockText(x.time)}
                    </b>
                  </li>
                ))}
              </ol>
            ) : (
              <p>
                No more trains today. The first one tomorrow is at about{' '}
                {clockText(side.trains[0]?.time ?? 5 * 3600)}.
              </p>
            )}
          </section>
        );
      })}
      <p className="screen-note">
        {clockText(t.seconds)} in Bengaluru, by {dayNames[service]}. Delays don’t show here.
      </p>
    </div>
  );
}
