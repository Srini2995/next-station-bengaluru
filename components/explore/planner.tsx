'use client';
import { Icon } from '@/components/ui/icons';
import { clockText } from '@/lib/clock';
import { lineById, stationById } from '@/lib/metro';
import type { Target } from '@/lib/spots';
import { kmText, minutesText, type Trip } from '@/lib/trip';
import { walkMinutes } from '@/lib/geo';
import { Finder } from './finder';

export type Way = 'metro' | 'auto' | 'car' | 'walk';

const stops = (n: number) => `${n} ${n === 1 ? 'stop' : 'stops'}`;

/** From, to, and every way to get there, with what it costs and how long it takes. */
export function Planner({
  from,
  to,
  trip,
  hereName,
  onFrom,
  onTo,
  onSwap,
  onRide,
  suggestions,
  canRide,
}: {
  from: Target | null;
  to: Target | null;
  trip: Trip | null;
  hereName: string;
  onFrom: (t: Target) => void;
  onTo: (t: Target) => void;
  onSwap: () => void;
  onRide: (way: Way) => void;
  suggestions: readonly Target[];
  canRide: boolean;
}) {
  const m = trip?.metro;
  return (
    <div className="plan">
      <div className="plan-ends">
        <Finder
          label="From"
          value={from?.name ?? hereName}
          placeholder="A place or a station"
          onPick={onFrom}
          suggestions={suggestions}
        />
        <Finder
          label="To"
          value={to?.name ?? ''}
          placeholder="Where to?"
          onPick={onTo}
          suggestions={suggestions}
        />
        <button
          type="button"
          className="plan-swap"
          onClick={onSwap}
          disabled={!from || !to}
          aria-label="Swap from and to"
        >
          <Icon name="swap" size={20} />
        </button>
      </div>
      {trip ? (
        <ul className="ways">
          <li data-best={m && m.minutes <= trip.car.minutes + 12 ? '' : undefined}>
            <Icon name="metro" />
            {m ? (
              <div>
                <p className="way-sum">
                  <b>{minutesText(m.minutes)}</b> <span>₹{m.fare}</span>
                </p>
                <ol className="legs">
                  {m.walk[0] > 0 ? (
                    <li>
                      Walk {walkMinutes(m.walk[0])} min to {m.from.name}
                    </li>
                  ) : null}
                  {m.legs.map((leg, i) => (
                    <li
                      key={leg.line + leg.stops[0]!}
                      style={{ '--c': lineById.get(leg.line)!.color } as React.CSSProperties}
                    >
                      {lineById.get(leg.line)!.name}, {stops(leg.stops.length - 1)} to{' '}
                      {stationById.get(leg.stops.at(-1)!)!.name}
                      {i === 0 && m.leaves !== null ? (
                        <small> Next train {clockText(m.leaves)}</small>
                      ) : null}
                    </li>
                  ))}
                  {m.walk[1] > 0 ? <li>Walk {walkMinutes(m.walk[1])} min</li> : null}
                </ol>
                {m.leaves === null ? (
                  <p className="way-note">The last train has left for today.</p>
                ) : null}
              </div>
            ) : (
              <p className="way-note">No metro line goes near enough to help.</p>
            )}
            {m && m.leaves !== null && canRide ? (
              <button type="button" className="way-go" onClick={() => onRide('metro')}>
                Ride
              </button>
            ) : null}
          </li>
          {(
            [
              ['auto', 'auto', trip.auto.minutes, `About ₹${trip.auto.fare} by the meter`, 'Ride'],
              ['car', 'car', trip.car.minutes, kmText(trip.metres), 'Drive'],
              [
                'walk',
                'walk',
                trip.walk.minutes,
                trip.walk.minutes > 90 ? 'A very long walk' : 'On foot',
                'Walk',
              ],
            ] as const
          ).map(([way, icon, minutes, note, go]) => (
            <li key={way}>
              <Icon name={icon} />
              <p className="way-sum">
                <b>{minutesText(minutes)}</b> <span>{note}</span>
              </p>
              {canRide ? (
                <button type="button" className="way-go" onClick={() => onRide(way)}>
                  {go}
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      {trip ? (
        <p className="plan-note">
          Metro times come from the timetable. Road and walking times are estimates for this hour of
          the day, not live traffic.
        </p>
      ) : null}
    </div>
  );
}
