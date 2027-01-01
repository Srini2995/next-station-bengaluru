import type { Metadata } from 'next';
import { Explore } from '@/components/explore/explore';
import { Still } from '@/components/world/still';

export const metadata: Metadata = {
  title: 'Explore the city in 3D',
  description:
    'Fly over Bengaluru, get on a metro train, a bus, an auto or a car, and travel along the real routes. Every train is where the timetable puts it right now.',
  alternates: { canonical: '/explore' },
  openGraph: {
    url: '/explore',
    images: [
      {
        url: '/share/explore.jpg',
        width: 1200,
        height: 630,
        alt: 'A metro train on its viaduct above Bengaluru',
      },
    ],
  },
};

export default function ExplorePage() {
  return (
    <main id="main" className="ex-page">
      <h1 className="hush">Explore Bengaluru</h1>
      <Still id="explore" eager />
      <Explore />
    </main>
  );
}
