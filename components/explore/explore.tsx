'use client';
import type { Route } from 'next';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Board } from '@/components/ui/board';
import { Icon } from '@/components/ui/icons';
import { Photo } from '@/components/ui/photo';
import { Labels, type Label } from '@/components/world/labels';
import { calm, useFrame, useStatus, world } from '@/components/world/store';
import { useWeather } from '@/components/world/weather';
import type { Ride, View } from '@/engine/city';
import type { Shot } from '@/engine/shot';
import { atSeconds, cityTime, clockText } from '@/lib/clock';
import { metresBetween, walkMetres, walkMinutes } from '@/lib/geo';
import {
  lineById,
  slugOf,
  stationById,
  stationIndex,
  stations,
  trainsAt,
  patterns,
  type LineId,
} from '@/lib/metro';
import type { Leg } from '@/lib/route';
import { placeById, targetById, targets, type Target } from '@/lib/spots';
import { sunTimes } from '@/lib/sun';
import { kmText, nextTrain, planTrip, type Trip } from '@/lib/trip';
import { inWords } from '@/lib/weather';
import { placePin, placeShot, stationPin, stationShot } from '@/lib/view';
import { attachControls } from './controls';
import { Finder } from './finder';
import { Planner, type Way } from './planner';
import { RidePanel } from './ride';

const labels: Label[] = targets.map((t) => {
  const station = t.station ? stationById.get(t.station)! : null;
  return station
    ? { ...stationPin(station), weight: station.lines.length > 1 ? 1.5 : 1, within: 5200 }
    : { ...placePin(placeById.get(t.id)!), weight: 2, within: 26_000 };
});

const favourites = [
  'lalbagh',
  'vidhana-soudha',
  'kr-market',
  'bangalore-palace',
  'bull-temple',
  'halasuru-lake',
  'nandi-hills',
  'airport',
].map((id) => targetById.get(id)!);
/** Where a car, auto or walk goes when nobody has said where. */
const surprises = [
  'bull-temple',
  'halasuru-lake',
  'bangalore-palace',
  'tipu-palace',
  'st-marys-basilica',
  'sankey-tank',
  'iskcon-temple',
  'lalbagh',
  'ub-city',
  'kr-market',
  'someshwara-temple',
  'chinnaswamy-stadium',
  'iisc',
];
const START: Shot = { x: 260, z: 760, up: 0, distance: 3400, turn: -24, tilt: 31 };

const shotOf = (t: Target, tall: boolean) =>
  t.station
    ? stationShot(stationById.get(t.station)!, tall)
    : placeShot(placeById.get(t.id)!, tall);

/** What someone types for a bus: "500D", "kia 9", "v-335e". */
const busNumber = (text: string): Target | null => {
  const t = text.trim().toUpperCase();
  return /^[A-Z]{0,4}[ -]?\d{1,4}[ -]?[A-Z]{0,3}$/.test(t)
    ? {
        id: `bus:${t}`,
        name: `Bus ${t}`,
        kn: 'ಬಸ್',
        kind: 'place',
        note: '',
        at: [0, 0],
        x: 0,
        z: 0,
      }
    : null;
};

/** A metro trip that is being ridden, change by change. */
interface Trail {
  legs: Leg[];
  i: number;
  to: Target;
  /** The train has called at a station of this part of the trip. */
  on: boolean;
}

const trainFor = (line: LineId, from: string, to: string, ms: number) => {
  const [a, b] = [stationIndex.get(from)!, stationIndex.get(to)!];
  return trainsAt(cityTime(ms)).find((t) => {
    if (t.line !== line) return false;
    const list = patterns[t.pattern]!.stops;
    const i = list.indexOf(a);
    return i !== -1 && list.indexOf(b, i + 1) !== -1 && (t.at === i || t.at === i - 1);
  });
};

export function Explore() {
  const status = useStatus();
  const weather = useWeather();
  const pad = useRef<HTMLDivElement>(null);
  const tools = useRef<ReturnType<typeof attachControls> | null>(null);
  const trail = useRef<Trail | null>(null);
  const goal = useRef<Target | null>(null);
  const [heading, setHeading] = useState<string>();
  const [sun, setSun] = useState({ rise: 24_300, set: 65_000 });
  const needle = useRef<HTMLSpanElement>(null);

  const [picked, setPicked] = useState<Target | null>(null);
  const [planning, setPlanning] = useState(false);
  const [from, setFrom] = useState<Target | null>(null);
  const [to, setTo] = useState<Target | null>(null);
  const [trip, setTrip] = useState<Trip | null>(null);
  const [ride, setRide] = useState<Ride | null>(null);
  const [view, setView] = useState<View>('beside');
  const [clock, setClock] = useState<{ seconds: number; live: boolean } | null>(null);
  const [rate, setRate] = useState(1);
  const [said, setSaid] = useState('');
  const [hint, setHint] = useState(true);

  const tall = () => innerWidth < innerHeight;
  const fly = (shot: Shot) => {
    const city = world.city;
    if (!city) return;
    if (calm()) city.setShot(shot, true);
    else city.fly(shot);
  };
  const quiet = useRef<ReturnType<typeof setTimeout>>(undefined);
  const say = (text: string) => {
    setSaid(text);
    clearTimeout(quiet.current);
    quiet.current = setTimeout(() => setSaid(''), 7000);
  };
  const aim = (t: Target | null) => {
    goal.current = t;
    setHeading(t?.name);
  };
  const now = () => world.city?.ms ?? Date.now();

  const showPlace = (t: Target) => {
    world.city?.leave();
    trail.current = null;
    setPicked(t);
    setPlanning(false);
    setRide(null);
    fly(shotOf(t, tall()));
    const url = new URL(location.href);
    url.search = '';
    url.searchParams.set('place', t.id);
    history.replaceState(null, '', url);
  };

  const plan = (a: Target | null, b: Target | null) => {
    setPlanning(true);
    setFrom(a);
    setTo(b);
    if (!b) return setTrip(null);
    const city = world.city;
    const start = a ?? here();
    const road = city ? city.roads.drive(start, b) : null;
    setTrip(
      planTrip(
        { name: start.name, at: start.at, ...(start.station ? { station: start.station } : {}) },
        { name: b.name, at: b.at, ...(b.station ? { station: b.station } : {}) },
        now(),
        road?.metres,
      ),
    );
  };

  /** The place in the middle of the picture. */
  const here = (): Target => {
    const s = world.city?.shot ?? START;
    const near = targets.reduce((best, t) =>
      Math.hypot(t.x - s.x, t.z - s.z) < Math.hypot(best.x - s.x, best.z - s.z) ? t : best,
    );
    return near;
  };

  const boardLeg = (legs: Leg[], i: number, dest: Target) => {
    const city = world.city!;
    const leg = legs[i]!;
    const [a, b] = [leg.stops[0]!, leg.stops.at(-1)!];
    const ms = city.ms;
    const leaves = nextTrain(leg.line, a, b, ms + (i === 0 ? 0 : 150_000))[0];
    if (leaves === undefined) return say('The last train has left for today.');
    const moment = atSeconds(ms, leaves) - 9000;
    const train =
      trainFor(leg.line, a, b, moment + 1000) ?? trainFor(leg.line, a, b, moment + 9500);
    if (!train) return say('That train is not on the timetable any more. Try again in a minute.');
    trail.current = { legs, i, to: dest, on: false };
    aim(dest);
    city.setMoment(moment + 1000);
    setClock({ seconds: cityTime(moment).seconds, live: Math.abs(moment - Date.now()) < 90_000 });
    city.board(train.key);
    setView('beside');
    say(
      `${lineById.get(leg.line)!.name} from ${stationById.get(a)!.name}. The clock is set to ${clockText(leaves)}, when the train leaves.`,
    );
  };

  const go = (way: Way, a: Target, b: Target) => {
    const city = world.city;
    if (!city) return;
    setPicked(null);
    setPlanning(false);
    aim(b);
    if (way === 'metro') {
      const legs = trip?.metro?.legs;
      if (legs) boardLeg(legs, 0, b);
      return;
    }
    trail.current = null;
    const road = city.go(way, a, b);
    if (!road) return say('No road connects these two on the map.');
    setView(city.view);
    say(
      `${way === 'walk' ? 'Walking' : way === 'car' ? 'Driving' : 'By auto'} to ${b.name}, ${kmText(road.metres)}.`,
    );
  };

  const hop = async (
    mode: 'metro' | 'bus' | 'car' | 'auto' | 'walk',
    line?: LineId,
    number?: string,
  ) => {
    const city = world.city;
    if (!city) return;
    const s = city.shot;
    setHint(false);
    trail.current = null;
    aim(null);
    if (mode === 'metro') {
      const train = city.nearestTrain(s.x, s.z, line);
      if (!train)
        return say('No trains are running now. Move the clock to a time between 5 am and 11 pm.');
      city.board(train.key);
    } else if (mode === 'bus') {
      say(number ? `Looking for bus ${number}.` : 'Looking for a bus nearby.');
      if (!(await city.boardBus(s.x, s.z, number)))
        return say(
          number
            ? `No bus ${number} is on the road right now. Try another time of day.`
            : 'No buses are out at this hour. Move the clock.',
        );
    } else {
      const start = here();
      const options = surprises
        .map((id) => targetById.get(id)!)
        .filter(
          (t) =>
            t.id !== picked?.id &&
            t.id !== start.id &&
            Math.hypot(t.x - s.x, t.z - s.z) < (mode === 'walk' ? 2600 : 9000) &&
            Math.hypot(t.x - s.x, t.z - s.z) > 700,
        );
      const end = options[Math.floor(Math.random() * options.length)] ?? targetById.get('lalbagh')!;
      go(mode, { ...start, x: s.x, z: s.z }, end);
      return;
    }
    setView('beside');
    setPicked(null);
    setPlanning(false);
    say(mode === 'bus' ? 'You’re on the bus.' : 'You’re on the train.');
  };

  const leave = () => {
    world.city?.leave();
    trail.current = null;
    setRide(null);
    say('You got off.');
  };

  // --- start up -----------------------------------------------------------------

  useEffect(() => world.show(), []);

  // The address bar and the 3D city are outside React, so this effect reads both once and sets the page up.
  /* oxlint-disable react/set-state-in-effect */
  useEffect(() => {
    const city = world.city;
    if (status !== 'ready' || !city || !pad.current) return;
    const wide = innerWidth > 900;
    city.shift.x = wide ? 0.12 : 0;
    city.shift.y = wide ? 0 : 0.06;
    city.setTime(null);
    city.setRate(1);
    const params = new URLSearchParams(location.search);
    const place = targetById.get(params.get('place') ?? '');
    const dest = targetById.get(params.get('to') ?? '');
    setSun(sunTimes(Date.now()));
    if (place || dest) {
      city.setShot(shotOf((place ?? dest)!, tall()), true);
      if (place) setPicked(place);
      if (dest) plan(targetById.get(params.get('from') ?? '') ?? targetById.get('m:KGWA')!, dest);
    } else if (calm()) city.setShot(START, true);
    else city.fly({ ...START, distance: tall() ? 4200 : START.distance });
    if (params.has('pictures')) void import('./pictures').then((m) => m.expose(city));
    const mode = params.get('ride');
    if (mode === 'bus' || mode === 'metro')
      setTimeout(() => void hop(mode, (params.get('line') as LineId | null) ?? undefined), 900);

    const made = attachControls(
      pad.current,
      city,
      (x, y) => {
        if (city.riding) return;
        const train = city.trainAt(x, y);
        if (train) {
          trail.current = null;
          aim(null);
          city.board(train);
          setView('beside');
          setPicked(null);
          setPlanning(false);
          say('You’re on the train.');
        }
      },
      () => setHint(false),
    );
    tools.current = made;
    return () => {
      made.off();
      tools.current = null;
      city.leave();
      city.setRate(1);
      city.setTime(null);
      city.shift.x = 0;
      city.shift.y = 0;
      city.clear = false;
    };
    // Runs once, when the city has loaded.
    // oxlint-disable-next-line react-hooks/exhaustive-deps, react/exhaustive-effect-dependencies
  }, [status]);
  /* oxlint-enable react/set-state-in-effect */

  const beat = useRef({ at: 0, done: false });
  useFrame((s, city) => {
    if (needle.current) needle.current.style.rotate = `${-s.shot.turn}deg`;
    const t = performance.now();
    if (t - beat.current.at < 250) return;
    beat.current.at = t;
    // Houses in front of a chosen place go down, so that it can be seen.
    city.clear = picked !== null;
    setRide(s.ride);
    setClock({
      seconds: s.time.seconds,
      live: city.rate === 1 && Math.abs(s.ms - Date.now()) < 90_000,
    });
    if (city.view !== view && s.ride) setView(city.view);
    const r = s.ride;
    const way = trail.current;
    const leg = way?.legs[way.i];
    const inLeg = leg !== undefined && r?.kind === 'metro' && leg.stops.includes(r.station.id);
    if (way && inLeg) way.on = true;
    const end = leg?.stops.at(-1);
    // At 30 times the speed a stop can pass between two looks, so being past it counts as well.
    const there =
      way?.on &&
      end !== undefined &&
      (!r || (r.kind === 'metro' && (inLeg ? r.stopped && r.station.id === end : true)));
    if (way && there) {
      if (way.i + 1 < way.legs.length) boardLeg(way.legs, way.i + 1, way.to);
      else {
        trail.current = null;
        showPlace(way.to);
        say(
          way.to.station === end
            ? `You’ve arrived at ${stationById.get(end)!.name}.`
            : `You’re at ${stationById.get(end)!.name}. ${way.to.name} is close by.`,
        );
      }
    } else if (r && r.kind !== 'metro' && r.kind !== 'bus' && r.done && goal.current) {
      const arrived = goal.current;
      aim(null);
      showPlace(arrived);
      say(`You’ve arrived at ${arrived.name}.`);
    }
  });

  // --- drawing --------------------------------------------------------------------

  const place = picked ? placeById.get(picked.id) : undefined;
  const station = picked?.station ? stationById.get(picked.station) : undefined;
  const nearest = useMemo(() => {
    if (!place) return null;
    const list = stations
      .map((s) => ({ s, m: walkMetres(metresBetween(place.at, [s.lat, s.lon])) }))
      .toSorted((a, b) => a.m - b.m);
    return list[0]!;
  }, [place]);
  const below = ride?.kind === 'metro' && ride.underground;
  const shown = below
    ? []
    : ride && view !== 'beside'
      ? labels.filter((l) => l.kind === 'place').map((l) => ({ ...l, within: 1100 }))
      : ride
        ? labels.map((l) => ({ ...l, within: l.kind === 'place' ? 1500 : 700 }))
        : labels;

  return (
    <div className="ex" data-riding={ride ? '' : undefined} data-view={ride ? view : undefined}>
      <div
        ref={pad}
        className="ex-pad"
        tabIndex={0}
        role="application"
        aria-label="Map of Bengaluru in 3D. Arrow keys move, and they drive once you’re in a car or an auto. Plus and minus change the height, Q and E turn. Everything on it can also be found with the search box."
      />
      {status === 'ready' ? (
        <Labels
          items={shown}
          picked={picked?.id ?? null}
          onPick={(id) => showPlace(targetById.get(id)!)}
        />
      ) : null}
      {ride && view === 'window' ? <div className="pane" aria-hidden="true" /> : null}

      {status === 'ready' ? null : <Waiting status={status} />}

      <div className="ex-side">
        <Finder
          big
          label="Find a place, a station or a bus"
          placeholder="Find a place, a station or a bus"
          onPick={(t) =>
            t.id.startsWith('bus:') ? void hop('bus', undefined, t.id.slice(4)) : showPlace(t)
          }
          suggestions={favourites}
          extra={busNumber}
        />

        {ride ? (
          <RidePanel
            ride={ride}
            view={view}
            goal={heading}
            onLeave={leave}
            onPress={(gas, turn) => world.city!.press(gas, turn)}
            onHands={(hand) => {
              if (hand) world.city!.takeWheel();
              else world.city!.giveWheel();
            }}
            onView={(v) => {
              world.city!.view = v;
              world.city!.glance.turn = 0;
              world.city!.glance.tilt = 0;
              setView(v);
            }}
          />
        ) : null}

        {planning && !ride ? (
          <section className="card" aria-label="Plan a trip">
            <Close onClick={() => setPlanning(false)} />
            <h2>Get there</h2>
            <Planner
              from={from}
              to={to}
              trip={trip}
              hereName="The middle of the map"
              suggestions={favourites}
              canRide={status === 'ready'}
              onFrom={(t) => plan(t, to)}
              onTo={(t) => plan(from, t)}
              onSwap={() => plan(to, from)}
              onRide={(way) => to && go(way, from ?? here(), to)}
            />
          </section>
        ) : null}

        {picked && !planning && !ride ? (
          <section className="card" aria-label={picked.name}>
            <Close onClick={() => setPicked(null)} />
            <Board
              as="h2"
              size="s"
              kn={picked.kn}
              name={station ? station.name : picked.name}
              colour={station ? lineById.get(station.lines[0]!)!.color : undefined}
            />
            {place ? (
              <>
                {place.photo ? <Photo id={place.id} alt={place.name} sizes="22rem" /> : null}
                <p>{place.line}</p>
                <dl className="facts">
                  {place.hours ? (
                    <div>
                      <dt>Open</dt>
                      <dd>{place.hours}</dd>
                    </div>
                  ) : null}
                  {nearest && nearest.m < 4000 ? (
                    <div>
                      <dt>Metro</dt>
                      <dd>
                        {nearest.s.name}, {walkMinutes(nearest.m)} min on foot
                      </dd>
                    </div>
                  ) : null}
                </dl>
              </>
            ) : null}
            {station ? (
              <p>
                {station.lines.map((l) => lineById.get(l)!.name).join(' and ')}.{' '}
                {station.level === 'underground'
                  ? 'Under the ground.'
                  : station.level === 'elevated'
                    ? 'Above the road.'
                    : 'At street level.'}
              </p>
            ) : null}
            <p className="card-do">
              <button
                type="button"
                className="button"
                onClick={() =>
                  plan(
                    from && from.id !== picked.id
                      ? from
                      : targetById.get(picked.id === 'm:KGWA' ? 'vidhana-soudha' : 'm:KGWA')!,
                    picked,
                  )
                }
              >
                Get there
              </button>
              <Link
                href={(station ? `/metro/${slugOf(station)}` : `/places/${picked.id}`) as Route}
              >
                {station ? 'Trains and exits' : 'Read its story'}
              </Link>
            </p>
          </section>
        ) : null}
      </div>

      <div className="ex-tools" role="group" aria-label="Move the view">
        <button type="button" onClick={() => tools.current?.zoom(0.6)} aria-label="Closer">
          <Icon name="plus" />
        </button>
        <button type="button" onClick={() => tools.current?.zoom(1.65)} aria-label="Further away">
          <Icon name="minus" />
        </button>
        <button type="button" onClick={() => tools.current?.turn(-120, 0)} aria-label="Turn left">
          <Icon name="left" />
        </button>
        <button type="button" onClick={() => tools.current?.turn(120, 0)} aria-label="Turn right">
          <Icon name="right" />
        </button>
        <button
          type="button"
          onClick={() =>
            tools.current?.turn(0, world.city && world.city.shot.tilt > 50 ? -170 : 130)
          }
          aria-label="Tip the view"
        >
          <Icon name="tilt" />
        </button>
        <button
          type="button"
          onClick={() => fly({ ...world.city!.shot, turn: 0 })}
          aria-label="Face north"
          disabled={status !== 'ready'}
        >
          <span ref={needle} className="needle">
            N
          </span>
        </button>
      </div>

      <div className="ex-bar">
        <div role="group" aria-label="Travel" className="modes">
          {(
            [
              ['metro', 'Metro'],
              ['bus', 'Bus'],
              ['auto', 'Auto'],
              ['car', 'Car'],
              ['walk', 'Walk'],
            ] as const
          ).map(([mode, name]) => (
            <button
              key={mode}
              type="button"
              disabled={status !== 'ready'}
              aria-pressed={ride?.kind === mode}
              onClick={() => void hop(mode)}
            >
              <Icon name={mode} />
              <span>{name}</span>
            </button>
          ))}
        </div>
        <div className="when">
          <p>
            <b>{clock ? clockText(clock.seconds) : '--:--'}</b>
            <button
              type="button"
              disabled={!clock || clock.live}
              onClick={() => {
                world.city?.setTime(null);
                setRate(1);
              }}
            >
              {!clock || clock.live ? 'Now' : 'Back to now'}
            </button>
            {weather && clock?.live ? (
              <span className="when-sky">
                {Math.round(weather.temp)} °C, {inWords(weather)}
              </span>
            ) : null}
          </p>
          <input
            type="range"
            min={0}
            max={1439}
            step={5}
            aria-label="Time of day"
            aria-valuetext={clock ? clockText(clock.seconds) : undefined}
            disabled={status !== 'ready'}
            value={clock ? Math.floor(clock.seconds / 60) : 720}
            style={
              {
                '--rise': `${(sun.rise / 864).toFixed(1)}%`,
                '--set': `${(sun.set / 864).toFixed(1)}%`,
              } as React.CSSProperties
            }
            onChange={(e) => world.city?.setTime(Number(e.target.value) * 60)}
          />
          <div role="group" aria-label="Speed of time" className="seg">
            {[1, 8, 30].map((r) => (
              <button
                key={r}
                type="button"
                disabled={status !== 'ready'}
                aria-pressed={rate === r}
                aria-label={`${r} times`}
                onClick={() => {
                  world.city?.setRate(r);
                  setRate(r);
                }}
              >
                {r}×
              </button>
            ))}
          </div>
        </div>
      </div>

      {hint && !said && status === 'ready' && !picked && !ride && !planning ? (
        <p className="ex-hint">
          Drag or use the arrow keys to move, scroll or pinch to come closer, right-drag or two
          fingers to turn. Tap a train to get on.
        </p>
      ) : null}
      <p className={said ? 'ex-hint' : 'hush'} role="status">
        {said}
      </p>
    </div>
  );
}

const Close = ({ onClick }: { onClick: () => void }) => (
  <button type="button" className="close" onClick={onClick} aria-label="Close">
    <Icon name="close" size={20} />
  </button>
);

function Waiting({ status }: { status: 'waiting' | 'loading' | 'off' }) {
  const [asked, setAsked] = useState(false);
  return (
    <div className="wait" role="status">
      {status === 'off' ? (
        <p>
          This browser can’t draw the city in 3D. Search and trip planning still work, and every
          place has <Link href={'/places' as Route}>its own page</Link>.
        </p>
      ) : status === 'loading' || asked ? (
        <p>Building the city, 845,000 buildings and 26,000 stretches of road.</p>
      ) : (
        <p>
          <button
            type="button"
            className="button"
            onClick={() => {
              setAsked(true);
              dispatchEvent(new Event('city:load'));
            }}
          >
            Load the 3D city
          </button>
        </p>
      )}
    </div>
  );
}
