import type { Metadata } from 'next';
import { Footer } from '@/components/chrome/footer';
import { JsonLd } from '@/components/ui/json-ld';
import { PlaceTile } from '@/components/places/tile';
import { kinds, places, type Kind } from '@/content/places';
import { absolute } from '@/lib/site';

export const metadata: Metadata = {
  title: `${places.length} places in Bengaluru, and a secret about each`,
  description:
    'Palaces, lakes, temples, markets, museums and dosa. What they are, when they open, how to get there by metro, and one thing even people who live here don’t know.',
  alternates: { canonical: '/places' },
  openGraph: {
    url: '/places',
    images: [
      {
        url: '/share/places.jpg',
        width: 1200,
        height: 630,
        alt: 'Baskets of flowers at KR Market',
      },
    ],
  },
};

const order: Kind[] = [
  'royal',
  'green',
  'food',
  'faith',
  'state',
  'museum',
  'street',
  'work',
  'beyond',
];

const data = {
  '@context': 'https://schema.org',
  '@type': 'ItemList',
  name: 'Places in Bengaluru',
  numberOfItems: places.length,
  itemListElement: places.map((p, i) => ({
    '@type': 'ListItem',
    position: i + 1,
    name: p.name,
    url: absolute(`/places/${p.id}`),
  })),
};

export default function Places() {
  return (
    <>
      <main id="main" className="page">
        <header className="page-head">
          <h1>
            <span lang="kn">ಊರು ಸುತ್ತೋಣ</span> <span>Around the city</span>
          </h1>
          <p>
            {places.length} places, from a rock that is three billion years old to a science gallery
            that opened in 2024. Each one comes with something many people who live here have never
            heard.
          </p>
        </header>
        <nav aria-label="Kinds of places" className="kinds">
          <ul>
            {order.map((k) => (
              <li key={k}>
                <a href={`#${k}`}>{kinds[k].name}</a>
              </li>
            ))}
          </ul>
        </nav>
        {order.map((k, n) => (
          <section key={k} id={k} className="kind">
            <h2>
              <span lang="kn">{kinds[k].kn}</span> <span>{kinds[k].name}</span>
            </h2>
            <div className="tiles">
              {places
                .filter((p) => p.kind === k)
                .map((p, i) => (
                  <PlaceTile
                    key={p.id}
                    place={p}
                    eager={n === 0 && i < 2}
                    sizes={
                      i === 0 ? '(max-width: 46rem) 92vw, 46vw' : '(max-width: 46rem) 45vw, 23vw'
                    }
                  />
                ))}
            </div>
          </section>
        ))}
      </main>
      <Footer />
      <JsonLd data={data} />
    </>
  );
}
