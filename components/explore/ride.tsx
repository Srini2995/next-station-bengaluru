'use client';
import { useRef } from 'react';
import type { Ride, View } from '@/engine/city';
import { Icon } from '@/components/ui/icons';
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
  onPress,
  onHands,
  goal,
}: {
  ride: Ride;
  view: View;
  onView: (v: View) => void;
  onLeave: () => void;
  /** Pedals and wheel, from -1 to 1. */
  onPress: (gas: number, turn: number) => void;
  /** Takes over the driving, or gives it back. */
  onHands: (hand: boolean) => void;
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
          <p className="ride-note">A real route, placed by BMTC’s timetable. Not live tracking.</p>
        </>
      ) : null}
      {ride.kind === 'car' || ride.kind === 'auto' || ride.kind === 'walk' ? (
        <>
          <p className="ride-what">
            <b>{ride.kind === 'walk' ? 'On foot' : ride.kind === 'car' ? 'By car' : 'By auto'}</b>{' '}
            {goal ? `to ${goal}` : ''}
          </p>
          <p className="ride-road">{ride.road || 'Side street'}</p>
          {ride.hand ? (
            <p className="ride-speed">
              <b>{Math.round(ride.speed)}</b> km/h
              {goal ? <span>{kmText(ride.away)} from the goal</span> : null}
            </p>
          ) : (
            <Progress
              done={ride.metre / ride.length}
              text={`${kmText(Math.max(0, ride.length - ride.metre))} to go`}
            />
          )}
          <Pedals onPress={onPress} foot={ride.kind === 'walk'} />
          <p className="ride-hands">
            {ride.hand ? (
              <button type="button" onClick={() => onHands(false)}>
                {ride.kind === 'walk' ? 'Show me the way again' : 'Let someone else drive'}
              </button>
            ) : (
              <button type="button" onClick={() => onHands(true)}>
                {ride.kind === 'walk' ? 'Walk by yourself' : 'Drive it yourself'}
              </button>
            )}{' '}
            {ride.hand ? null : <span className="keys-only">with the arrow keys</span>}
          </p>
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

/** Buttons to hold down: the same as the arrow keys. */
function Pedals({
  onPress,
  foot,
}: {
  onPress: (gas: number, turn: number) => void;
  foot: boolean;
}) {
  const held = useRef({ gas: 0, turn: 0 });
  const hold = (gas: number, turn: number) => {
    const set = (on: number) => {
      if (gas) held.current.gas = gas * on;
      if (turn) held.current.turn = turn * on;
      onPress(held.current.gas, held.current.turn);
    };
    return {
      onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        set(1);
      },
      onPointerUp: () => set(0),
      onPointerCancel: () => set(0),
      onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
      onKeyDown: (e: React.KeyboardEvent) => {
        if (e.key === ' ' || e.key === 'Enter') set(1);
      },
      onKeyUp: (e: React.KeyboardEvent) => {
        if (e.key === ' ' || e.key === 'Enter') set(0);
      },
      onBlur: () => set(0),
    };
  };
  return (
    <div className="pedals" role="group" aria-label={foot ? 'Walk' : 'Drive'}>
      <button type="button" aria-label="Left" {...hold(0, -1)}>
        <Icon name="west" />
      </button>
      <button type="button" aria-label="Right" {...hold(0, 1)}>
        <Icon name="east" />
      </button>
      <button type="button" aria-label={foot ? 'Back' : 'Brake, then back'} {...hold(-1, 0)}>
        <Icon name="south" />
      </button>
      <button type="button" aria-label="Forward" data-go="" {...hold(1, 0)}>
        <Icon name="north" />
      </button>
    </div>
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
        <span className="ride-note">
          {ride.underground ? 'In the tunnel.' : 'Above the road.'} By the timetable, not live.
        </span>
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
