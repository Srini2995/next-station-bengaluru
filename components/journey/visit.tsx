'use client';
import type { Route } from 'next';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Board } from '@/components/ui/board';
import { Icon } from '@/components/ui/icons';
import { Photo } from '@/components/ui/photo';
import { kinds, places, type Kind, type Place } from '@/content/places';
import type { Shot } from '@/engine/shot';
import { metresBetween, walkMetres, walkMinutes } from '@/lib/geo';
import { stations } from '@/lib/metro';
import { placeById, search } from '@/lib/spots';
import { lightHour, placePin, placeShot } from '@/lib/view';

const order: Kind[] = [
  'royal',
  'state',
  'faith',
  'green',
  'museum',
  'food',
  'street',
  'work',
  'beyond',
];
/** As they are listed, so that “next” is the one below. */
const line: readonly Place[] = order.flatMap((k) => places.filter((p) => p.kind === k));

/** What the journey needs to know to fly to a place. */
export interface Stay {
  id: string;
  shot: Shot;
  /** Hour of the day with the sun on the side you look at. */
  hour: number;
  pin: ReturnType<typeof placePin>;
}

export const stayAt = (id: string): Stay | null => {
  const p = placeById.get(id);
  if (!p) return null;
  const shot = placeShot(p, innerWidth < innerHeight);
  return { id, shot, hour: id === 'nandi-hills' ? 7 : lightHour(shot.turn), pin: placePin(p) };
};

/** The place before or after this one in the list. */
export const beside = (id: string, step: 1 | -1) =>
  line[(line.findIndex((p) => p.id === id) + step + line.length) % line.length]!.id;

/** Every place on the site in one list, and a card for the one you chose. The trip waits behind it. */
export function Visit({
  at,
  onGo,
  onClose,
}: {
  /** The place on show, or null for the list. */
  at: string | null;
  onGo: (id: string | null) => void;
  onClose: () => void;
}) {
  const box = useRef<HTMLElement>(null);
  const [text, setText] = useState('');
  const [last, setLast] = useState<string | null>(null);
  const place = at ? placeById.get(at) : undefined;
  const found = useMemo(() => {
    if (!text.trim()) return null;
    const hit = new Set(
      search(text, 60)
        .filter((t) => t.kind === 'place')
        .map((t) => t.id),
    );
    return line.filter((p) => hit.has(p.id));
  }, [text]);

  // Start reading at the top of each card. Coming back to the list, show where you were.
  useEffect(() => {
    const el = box.current!;
    if (at) el.scrollTop = 0;
    else el.querySelector<HTMLElement>('[aria-current]')?.scrollIntoView({ block: 'center' });
    el.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
  }, [at]);

  const go = (id: string) => {
    setLast(id);
    onGo(id);
  };
  const metro = place
    ? stations
        .map((s) => ({ s, m: walkMetres(metresBetween(place.at, [s.lat, s.lon])) }))
        .reduce((a, b) => (b.m < a.m ? b : a))
    : null;

  return (
    <aside ref={box} className="visit" data-place={place ? '' : undefined} aria-label="Places">
      <button type="button" className="close" onClick={onClose} aria-label="Back to the trip">
        <Icon name="close" size={20} />
      </button>
      {place ? (
        <>
          <Board as="h2" size="s" kn={place.kn} name={place.name} focus />
          {place.photo ? <Photo id={place.id} alt={place.name} sizes="25rem" /> : null}
          <p>
            <b>{place.line}</b>
          </p>
          {place.story.map((s) => (
            <p key={s}>{s}</p>
          ))}
          <p className="visit-secret">{place.secret}</p>
          <dl className="facts">
            {place.hours ? (
              <div>
                <dt>Open</dt>
                <dd>{place.hours}</dd>
              </div>
            ) : null}
            {metro && metro.m < 4000 ? (
              <div>
                <dt>Metro</dt>
                <dd>
                  {metro.s.name}, {walkMinutes(metro.m)} min on foot
                </dd>
              </div>
            ) : null}
          </dl>
          <p className="stop-do">
            <Link className="button" href={`/explore?to=${place.id}` as Route}>
              Ride there
            </Link>
            <Link href={`/places/${place.id}` as Route}>Its own page, with sources</Link>
          </p>
          <div className="visit-move">
            <button type="button" onClick={() => go(beside(place.id, -1))}>
              <Icon name="west" size={20} /> {placeById.get(beside(place.id, -1))!.name}
            </button>
            <button type="button" onClick={() => onGo(null)}>
              <Icon name="list" size={20} /> All places
            </button>
            <button type="button" onClick={() => go(beside(place.id, 1))}>
              {placeById.get(beside(place.id, 1))!.name} <Icon name="east" size={20} />
            </button>
          </div>
        </>
      ) : (
        <>
          <h2 tabIndex={-1}>{places.length} places</h2>
          <p>Choose one and fly there. The trip waits for you.</p>
          <label className="visit-find">
            <span className="hush">Find a place</span>
            <input
              type="search"
              placeholder="Find a place"
              autoComplete="off"
              spellCheck={false}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </label>
          {found?.length === 0 ? (
            <p role="status">Nothing by that name. Stations and buses are on the map.</p>
          ) : null}
          {(found ? [null] : order).map((kind) => (
            <section key={kind ?? 'found'}>
              {kind ? (
                <h3>
                  <span lang="kn">{kinds[kind].kn}</span> {kinds[kind].name}
                </h3>
              ) : null}
              <ul>
                {(found ?? line.filter((p) => p.kind === kind)).map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      aria-current={p.id === last || undefined}
                      onClick={() => go(p.id)}
                    >
                      {p.photo ? (
                        <Photo id={p.id} alt="" sizes="4.5rem" />
                      ) : (
                        <picture>
                          <img
                            src={`/stills/${p.id}-800.webp`}
                            alt=""
                            width={800}
                            height={500}
                            loading="lazy"
                            decoding="async"
                          />
                        </picture>
                      )}
                      <span>
                        <span lang="kn">{p.kn}</span> <b>{p.name}</b>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </>
      )}
    </aside>
  );
}
