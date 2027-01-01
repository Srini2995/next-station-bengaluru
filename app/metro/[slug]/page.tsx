import type { Metadata, Route } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Footer } from '@/components/chrome/footer';
import { JsonLd } from '@/components/ui/json-ld';
import { FareFinder } from '@/components/metro/fare-finder';
import { NextTrains } from '@/components/metro/next-trains';
import { PlaceTile } from '@/components/places/tile';
import { Board } from '@/components/ui/board';
import { PlaceView } from '@/components/world/place-view';
import { Still } from '@/components/world/still';
import { places } from '@/content/places';
import { clockText } from '@/lib/clock';
import { metresBetween, walkMetres, walkMinutes } from '@/lib/geo';
import {
  departuresFrom,
  lineById,
  slugOf,
  stationById,
  stationBySlug,
  stations,
  type ServiceId,
  type Station,
} from '@/lib/metro';
import { absolute } from '@/lib/site';
import { kmText } from '@/lib/trip';
import { stationPin, stationShot } from '@/lib/view';

export const dynamicParams = false;
export const generateStaticParams = () => stations.map((s) => ({ slug: slugOf(s) }));

export async function generateMetadata({ params }: PageProps<'/metro/[slug]'>): Promise<Metadata> {
  const s = stationBySlug.get((await params).slug);
  if (!s) return {};
  const path = `/metro/${slugOf(s)}`;
  const on = s.lines.map((l) => lineById.get(l)!.name).join(' and ');
  return {
    title: `${s.name} metro station (${s.kn})`,
    description: `Next trains, first and last trains, exits and fares for ${s.name} on the ${on} in Bengaluru, and what to see on foot from there.`,
    alternates: { canonical: path },
    openGraph: {
      url: path,
      images: [
        { url: `/share/line-${s.lines[0]}.jpg`, width: 1200, height: 630, alt: `The ${on}` },
      ],
    },
  };
}

/** "Nadaprabhu Kempegowda Station, Majestic – Entrance A" is simply "A" here. */
const exits = (s: Station) => {
  const names = s.exits.map(([name]) => name.split('Entrance').at(-1)!.trim()).filter(Boolean);
  return names.length > 0 ? [...new Set(names)].toSorted().join(', ') : 'One';
};

const levels = {
  underground: 'under the ground',
  elevated: 'above the road',
  ground: 'at street level',
} as const;
const services: [ServiceId, string][] = [
  ['monday', 'Monday'],
  ['weekday', 'Tuesday to Saturday'],
  ['sunday', 'Sunday'],
];

export default async function StationPage({ params }: PageProps<'/metro/[slug]'>) {
  const s = stationBySlug.get((await params).slug);
  if (!s) notFound();
  const line = lineById.get(s.lines[0]!)!;
  const around = places
    .map((p) => ({ p, m: walkMetres(metresBetween([s.lat, s.lon], p.at)) }))
    .toSorted((a, b) => a.m - b.m)
    .slice(0, 4);
  const beside = s.lines.flatMap((id) => {
    const l = lineById.get(id)!;
    const i = l.stations.indexOf(s.id);
    return [l.stations[i - 1], l.stations[i + 1]]
      .filter((x) => x !== undefined)
      .map((x) => ({ line: l, station: stationById.get(x)! }));
  });
  const edge = (service: ServiceId) => {
    const all = departuresFrom(s.id, service);
    return [all[0]?.time, all.at(-1)?.time] as const;
  };
  const data = [
    {
      '@context': 'https://schema.org',
      '@type': 'SubwayStation',
      name: `${s.name} metro station`,
      alternateName: [s.kn, s.full],
      url: absolute(`/metro/${slugOf(s)}`),
      geo: { '@type': 'GeoCoordinates', latitude: s.lat, longitude: s.lon },
      containedInPlace: { '@type': 'City', name: 'Bengaluru' },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Metro', item: absolute('/metro') },
        { '@type': 'ListItem', position: 2, name: s.name, item: absolute(`/metro/${slugOf(s)}`) },
      ],
    },
  ];
  return (
    <>
      <main id="main" className="about-place">
        <div className="look-wrap">
          <Still id={`line-${line.id}`} eager />
          <PlaceView shot={stationShot(s)} pin={stationPin(s)} />
          <Board as="h1" size="l" kn={s.kn} name={s.name} colour={line.color}>
            <span className="hush"> metro station</span>
          </Board>
        </div>
        <div className="sheet">
          <div className="sheet-main">
            <p className="lead">
              On the {s.lines.map((l) => lineById.get(l)!.name).join(' and the ')},{' '}
              {levels[s.level]}.{s.full !== s.name ? ` Its full name is ${s.full}.` : ''}
            </p>
            <h2>Next trains</h2>
            <NextTrains station={s.id} />
          </div>
          <aside className="sheet-side" aria-label="Station facts">
            <p className="side-do">
              <Link className="button" href={`/explore?place=m:${s.id}` as Route}>
                See it on the map
              </Link>
            </p>
            <dl className="facts facts-big">
              {services.map(([id, name]) => {
                const [first, last] = edge(id);
                return first === undefined || last === undefined ? null : (
                  <div key={id}>
                    <dt>{name}</dt>
                    <dd>
                      First {clockText(first)}, last {clockText(last)}
                    </dd>
                  </div>
                );
              })}
              <div>
                <dt>Beside it</dt>
                <dd>
                  {beside.map((b, i) => (
                    <span key={b.line.id + b.station.id}>
                      {i > 0 ? ', ' : ''}
                      <Link href={`/metro/${slugOf(b.station)}` as Route}>{b.station.name}</Link>
                    </span>
                  ))}
                </dd>
              </div>
              {s.exits.length > 0 ? (
                <div>
                  <dt>Exits</dt>
                  <dd>{exits(s)}</dd>
                </div>
              ) : null}
            </dl>
          </aside>
          <section className="full">
            <h2>Fare from here</h2>
            <FareFinder start={s.id} />
          </section>
          <section className="around">
            <h2>What’s near</h2>
            <div className="tiles tiles-even">
              {around.map(({ p, m }) => (
                <PlaceTile
                  key={p.id}
                  place={p}
                  note={m < 4000 ? `${walkMinutes(m)} min on foot` : `${kmText(m)} away`}
                  sizes="(max-width: 46rem) 45vw, 23vw"
                />
              ))}
            </div>
          </section>
        </div>
      </main>
      <Footer />
      <JsonLd data={data} />
    </>
  );
}
