'use client';
import type { Ride, View } from '@/engine/city';
import { lineById, stationById, type LineId } from '@/lib/metro';
import { kmText } from '@/lib/trip';
import { Announcer } from './announcer';

const views: [View, string][] = [
  ['beside', 'Beside'],
  ['front', 'Front'],
  ['window', 'Window'],
];

/** What you see while riding: where you are, what is next, and how to look. */
export function RidePanel({
  ride,
  view,
  onView,
  onLeave,
  goal,
}: {
  ride: Ride;
  view: View;
  onView: (v: View) => void;
  onLeave: () => void;
  goal?: string | undefined;
}) {
  const choices = ride.kind === 'metro' || ride.kind === 'bus' ? views : views.slice(0, 2);
  return (
    <section className="ride" aria-label="Your ride">
      {ride.kind === 'metro' ? <MetroRide ride={ride} /> : null}
      {ride.kind === 'bus' ? (
        <>
          <p className="ride-what">
            <b>{ride.label}</b> bus to {ride.to}
          </p>
          <Progress
            done={ride.metre / ride.length}
            text={`${kmText(Math.max(0, ride.length - ride.metre))} to the last stop`}
          />
        </>
      ) : null}
      {ride.kind === 'car' || ride.kind === 'auto' || ride.kind === 'walk' ? (
        <>
          <p className="ride-what">
            <b>{ride.kind === 'walk' ? 'On foot' : ride.kind === 'car' ? 'By car' : 'By auto'}</b>{' '}
            {goal ? `to ${goal}` : ''}
          </p>
          <p className="ride-road">{ride.road || 'Side street'}</p>
          <Progress
            done={ride.metre / ride.length}
            text={`${kmText(Math.max(0, ride.length - ride.metre))} to go`}
          />
        </>
      ) : null}
      <div className="ride-do">
        {ride.kind === 'walk' ? null : (
          <div role="group" aria-label="View" className="seg">
            {choices.map(([v, name]) => (
              <button key={v} type="button" aria-pressed={view === v} onClick={() => onView(v)}>
                {name}
              </button>
            ))}
          </div>
        )}
        <button type="button" className="button" onClick={onLeave}>
          {ride.kind === 'walk' ? 'Stop here' : 'Get off'}
        </button>
      </div>
    </section>
  );
}

const Progress = ({ done, text }: { done: number; text: string }) => (
  <p className="ride-progress">
    <span style={{ '--done': Math.min(1, done) } as React.CSSProperties} />
    {text}
  </p>
);

/** The strip above the doors of a coach. */
function MetroRide({ ride }: { ride: Extract<Ride, { kind: 'metro' }> }) {
  const line = lineById.get(ride.line as LineId)!;
  const order = line.stations;
  const [here, end] = [order.indexOf(ride.station.id), order.indexOf(ride.to.id)];
  const step = end >= here ? 1 : -1;
  const ahead: string[] = [];
  for (let i = here; i !== end + step && ahead.length < 6; i += step) ahead.push(order[i]!);
  const more = Math.abs(end - here) + 1 - ahead.length;
  return (
    <>
      <p className="ride-what">
        <b>{line.name}</b> to {ride.to.name}
      </p>
      <p className="ride-next" aria-live="polite">
        <span>{ride.stopped || !ride.next ? 'This station is' : 'Next station'}</span>
        <span lang="kn">{(ride.stopped || !ride.next ? ride.station : ride.next).kn}</span>
        <b>{(ride.stopped || !ride.next ? ride.station : ride.next).name}</b>
      </p>
      <ol className="coach" style={{ '--c': line.color } as React.CSSProperties}>
        {ahead.map((id, i) => (
          <li key={id} data-here={i === 0 || undefined}>
            {stationById.get(id)!.name}
          </li>
        ))}
        {more > 0 ? <li data-more>{more} more</li> : null}
      </ol>
      <p className="ride-foot">
        <span>{ride.underground ? 'In the tunnel' : 'Above the road'}</span>
        {'speechSynthesis' in globalThis ? (
          <Announcer
            next={ride.stopped || !ride.next ? ride.station : ride.next}
            stopped={ride.stopped}
          />
        ) : null}
      </p>
    </>
  );
}
