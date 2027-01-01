import type { Metadata } from 'next';
import { Footer } from '@/components/chrome/footer';
import { JsonLd } from '@/components/ui/json-ld';
import { Journey } from '@/components/journey/journey';
import { Still } from '@/components/world/still';
import { places } from '@/content/places';
import { absolute, site } from '@/lib/site';

export const metadata: Metadata = { alternates: { canonical: '/' } };

const data = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: site.name,
  alternateName: site.kn,
  url: absolute('/'),
  description: site.description,
  inLanguage: ['en-IN', 'kn'],
  about: {
    '@type': 'City',
    name: 'Bengaluru',
    alternateName: ['ಬೆಂಗಳೂರು', 'Bangalore'],
    sameAs: 'https://www.wikidata.org/wiki/Q1355',
  },
};

export default function Home() {
  return (
    <>
      <main id="main" className="home">
        <Still id="home" eager />
        <Journey count={places.length} />
      </main>
      <Footer />
      <JsonLd data={data} />
    </>
  );
}
