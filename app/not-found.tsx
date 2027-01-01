import type { Metadata, Route } from 'next';
import Link from 'next/link';
import { Footer } from '@/components/chrome/footer';
import { Board } from '@/components/ui/board';

export const metadata: Metadata = { title: 'This station doesn’t exist', robots: { index: false } };

export default function NotFound() {
  return (
    <>
      <main id="main" className="page lost">
        <Board as="h1" size="l" kn="ಈ ನಿಲ್ದಾಣ ಇಲ್ಲ" name="No such station" />
        <p className="lead">
          The train doesn’t stop here, because there is no “here”. The address may be old or
          mistyped.
        </p>
        <p className="side-do">
          <Link className="button" href="/explore">
            Open the map
          </Link>
          <Link className="button" data-quiet href={'/places' as Route}>
            See all places
          </Link>
        </p>
      </main>
      <Footer />
    </>
  );
}
