'use client';
import type { Route } from 'next';
import Link from 'next/link';
import { useState } from 'react';
import { fare, lineById, lines, stationById } from '@/lib/metro';
import { metroRoute } from '@/lib/route';
import { minutesText } from '@/lib/trip';

const Select = ({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) => (
  <label>
    {label}
    <select value={value} onChange={(e) => onChange(e.target.value)}>
      {lines.map((line) => (
        <optgroup key={line.id} label={line.name}>
          {line.stations
            .filter((id) => stationById.get(id)!.lines[0] === line.id)
            .map((id) => (
              <option key={id} value={id}>
                {stationById.get(id)!.name}
              </option>
            ))}
        </optgroup>
      ))}
    </select>
  </label>
);

export function FareFinder({ start = 'KGWA' }: { start?: string }) {
  const [from, setFrom] = useState(start);
  const [to, setTo] = useState(start === 'ETCT' ? 'KGWA' : 'ETCT');
  const route = metroRoute(from, to);
  return (
    <div className="fare">
      <div className="fare-ends">
        <Select label="From" value={from} onChange={setFrom} />
        <Select label="To" value={to} onChange={setTo} />
      </div>
      <output className="fare-sum">
        {route ? (
          <>
            <b>₹{fare(from, to)}</b>
            <span>
              About {minutesText(Math.round(route.seconds / 60) + 3)}.{' '}
              {route.legs
                .map(
                  (l, i) =>
                    `${i > 0 ? `Change at ${stationById.get(l.stops[0]!)!.name} to the ` : ''}${lineById.get(l.line)!.name}, ${l.stops.length - 1} ${l.stops.length === 2 ? 'stop' : 'stops'}`,
                )
                .join('. ')}
              .
            </span>
          </>
        ) : (
          <span>You’re already there.</span>
        )}
      </output>
      <p>
        <Link href={`/explore?from=m:${from}&to=m:${to}` as Route}>Ride it in 3D</Link>
      </p>
    </div>
  );
}
