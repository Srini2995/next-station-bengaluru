import type { Metadata, Route } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Footer } from '@/components/chrome/footer';
import { JsonLd } from '@/components/ui/json-ld';
import { PlaceTile } from '@/components/places/tile';
import { Board } from '@/components/ui/board';
import { Photo, photoOf } from '@/components/ui/photo';
import { PlaceView } from '@/components/world/place-view';
import { Still } from '@/components/world/still';
import { kinds, places } from '@/content/places';
import { metresBetween, walkMetres, walkMinutes } from '@/lib/geo';
import { lineById, slugOf, stationById, stations } from '@/lib/metro';
import { absolute } from '@/lib/site';
import { kmText, minutesText, planTrip } from '@/lib/trip';
import { placePin, placeShot } from '@/lib/view';

export const dynamicParams = false;
export const generateStaticParams = () => places.map((p) => ({ slug: p.id }));

const find = (slug: string) => places.find((p) => p.id === slug);

export async function generateMetadata({ params }: PageProps<'/places/[slug]'>): Promise<Metadata> {
  const place = find((await params).slug);
  if (!place) return {};
  const path = `/places/${place.id}`;
  return {
    title: `${place.name} (${place.kn})`,
    description:
      `${place.line} ${place.hours ? `Open ${place.hours}.` : ''} How to get there by metro, and its story.`.slice(
        0,
        200,
      ),
    alternates: { canonical: path },
    openGraph: {
      type: 'article',
      url: path,
      images: [{ url: `/share/${place.id}.jpg`, width: 1200, height: 630, alt: place.name }],
    },
  };
}

/** A weekday at eleven in the morning. */
const USUAL = Date.UTC(2027, 0, 5, 5, 30);

export default async function PlacePage({ params }: PageProps<'/places/[slug]'>) {
  const place = find((await params).slug);
  if (!place) notFound();
  const near = stations
    .map((s) => ({ s, m: walkMetres(metresBetween(place.at, [s.lat, s.lon])) }))
    .toSorted((a, b) => a.m - b.m)[0]!;
  const hub = stationById.get('KGWA')!;
  const trip = planTrip(
    { name: 'Majestic', at: [hub.lat, hub.lon], station: 'KGWA' },
    { name: place.name, at: place.at },
    USUAL,
  );
  const around = places
    .filter((p) => p.id !== place.id)
    .map((p) => ({ p, m: metresBetween(place.at, p.at) }))
    .toSorted((a, b) => a.m - b.m)
    .slice(0, 4);
  const photo = place.photo ? photoOf(place.id) : null;
  const data = [
    {
      '@context': 'https://schema.org',
      '@type': 'TouristAttraction',
      name: place.name,
      alternateName: place.kn,
      description: place.line,
      url: absolute(`/places/${place.id}`),
      geo: { '@type': 'GeoCoordinates', latitude: place.at[0], longitude: place.at[1] },
      containedInPlace: { '@type': 'City', name: 'Bengaluru' },
      ...(photo
        ? {
            image: {
              '@type': 'ImageObject',
              contentUrl: absolute(`/photos/${place.id}-${photo.sizes.at(-1)}.webp`),
              creditText: photo.by,
              license: photo.licenceUrl,
              acquireLicensePage: photo.page,
              creator: { '@type': 'Person', name: photo.by },
              copyrightNotice: `${photo.by}, ${photo.licence}`,
            },
          }
        : {}),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Places', item: absolute('/places') },
        {
          '@type': 'ListItem',
          position: 2,
          name: place.name,
          item: absolute(`/places/${place.id}`),
        },
      ],
    },
  ];
  return (
    <>
      <main id="main" className="about-place">
        <div className="look-wrap">
          <Still id={place.id} eager />
          <PlaceView shot={placeShot(place)} pin={placePin(place)} />
          <Board as="h1" size="l" kn={place.kn} name={place.name} />
        </div>
        <div className="sheet">
          <div className="sheet-main">
            <p className="lead">{place.line}</p>
            {place.photo ? (
              <Photo id={place.id} alt={place.name} sizes="(max-width: 60rem) 92vw, 46rem" credit />
            ) : null}
            <div className="story">
              {place.story.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </div>
            <div className="secret">
              <h2>Few people know</h2>
              <p>{place.secret}</p>
            </div>
          </div>
          <aside className="sheet-side" aria-label="Visit">
            <p className="side-do">
              <Link className="button" href={`/explore?to=${place.id}` as Route}>
                Get there
              </Link>
              <Link className="button" data-quiet href={`/explore?place=${place.id}` as Route}>
                See it on the map
              </Link>
            </p>
            <dl className="facts facts-big">
              {place.hours ? (
                <div>
                  <dt>Open</dt>
                  <dd>{place.hours}</dd>
                </div>
              ) : null}
              {place.cost ? (
                <div>
                  <dt>Entry</dt>
                  <dd>{place.cost}</dd>
                </div>
              ) : null}
              {place.official ? (
                <div>
                  <dt>Check</dt>
                  <dd>
                    <a href={place.official.url}>{place.official.name}</a>. Hours and prices change,
                    so look before you go.
                  </dd>
                </div>
              ) : null}
              <div>
                <dt>Metro</dt>
                <dd>
                  <Link href={`/metro/${slugOf(near.s)}` as Route}>{near.s.name}</Link>,{' '}
                  {near.m < 4000
                    ? `${kmText(near.m)} away, ${walkMinutes(near.m)} min on foot`
                    : `${kmText(near.m)} away. You’ll need a car or a bus for the rest`}
                </dd>
              </div>
              {trip.metro ? (
                <div>
                  <dt>From Majestic</dt>
                  <dd>
                    {minutesText(trip.metro.minutes)} for ₹{trip.metro.fare}, by{' '}
                    {trip.metro.legs.map((l) => lineById.get(l.line)!.name).join(', then ')}
                  </dd>
                </div>
              ) : (
                <div>
                  <dt>From Majestic</dt>
                  <dd>About {minutesText(trip.car.minutes)} by road</dd>
                </div>
              )}
              {place.since ? (
                <div>
                  <dt>{place.id === 'lalbagh-rock' ? 'Age' : 'Since'}</dt>
                  <dd>{place.since}</dd>
                </div>
              ) : null}
              <div>
                <dt>Kind</dt>
                <dd>
                  <Link href={`/places#${place.kind}` as Route}>{kinds[place.kind].name}</Link>
                </dd>
              </div>
            </dl>
            <p className="sources">
              Sources:{' '}
              {place.sources.map((s, i) => (
                <span key={s.url}>
                  {i > 0 ? ', ' : ''}
                  <a href={s.url}>{s.name}</a>
                </span>
              ))}
              . Position from <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>.
            </p>
          </aside>
          <section className="around">
            <h2>Close by</h2>
            <div className="tiles tiles-even">
              {around.map(({ p, m }) => (
                <PlaceTile
                  key={p.id}
                  place={p}
                  note={`${kmText(walkMetres(m))} away`}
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
