import type { Metadata, Route } from 'next';
import Link from 'next/link';
import { Footer } from '@/components/chrome/footer';
import photos from '@/content/photos.json';
import { places } from '@/content/places';
import { site } from '@/lib/site';

export const metadata: Metadata = {
  title: 'How this city was built',
  description:
    'Where the map, the timetables and the photos come from, what is measured and what is drawn by hand, and how the 3D city runs in a browser.',
  alternates: { canonical: '/about' },
  openGraph: {
    url: '/about',
    images: [
      {
        url: '/share/explore.jpg',
        width: 1200,
        height: 630,
        alt: 'Bengaluru in 3D, seen from above Cubbon Park',
      },
    ],
  },
};

const name = new Map(places.map((p) => [p.id, p.name]));

export default function About() {
  return (
    <>
      <main id="main" className="page words">
        <header className="page-head">
          <h1>
            <span lang="kn">ಹೇಗೆ ಕಟ್ಟಿದೆ</span> <span>How it was built</span>
          </h1>
          <p>
            Bengaluru is easy to complain about and hard to leave. This site is for looking at it
            properly: the whole city, as it is this minute, made from open data.
          </p>
        </header>

        <section id="real">
          <h2>What is real</h2>
          <ul className="plainlist">
            <li>
              <b>Every building stands where it stands.</b> There are 845,752 outlines on the map of
              31 December 2026, and nearly all of them are here. Streets, lakes, parks, railways and
              runways come from the same map,{' '}
              <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>.
            </li>
            <li>
              <b>The metro runs by its timetable.</b> Each train is at the spot where the timetable
              of 5 December 2026 puts it at this second, on tracks that go up and down where the
              real ones do. It isn’t live tracking: when a train is late, this site doesn’t know.
            </li>
            <li>
              <b>So do the buses.</b> BMTC’s timetable has 62,794 trips on a weekday. They follow
              the real routes between stops, at an even speed.
            </li>
            <li>
              <b>The ground is the real ground,</b> with a height for every 90 metres. That’s why
              some roads climb.
            </li>
            <li>
              <b>The sun is where it is.</b> Its place in the sky is worked out for Bengaluru from
              the clock, and so are the shadows.
            </li>
            <li>
              <b>The weather is the weather now.</b> Your browser asks{' '}
              <a href="https://open-meteo.com/">Open-Meteo</a> for the temperature, cloud and rain
              over the middle of the city. When the clock shows the real time, so does the sky.
            </li>
            <li>
              <b>The trees flower in their own months.</b> In January it’s the pink trumpets.
            </li>
          </ul>
        </section>

        <section>
          <h2>What is a guess, or drawn by hand</h2>
          <ul className="plainlist">
            <li>
              Only 15,912 buildings have a height on the map. For the others it is estimated from
              the size of the plot. Colours, windows, water tanks and shop boards are made up.
            </li>
            <li>
              About fifty landmarks are modelled by hand, in code, from photos and plans. They have
              the right size and place, but not every detail. Which way some of the smaller temples
              face is a guess. So are the houses inside Devanahalli Fort, the planes at Yelahanka,
              and everything you see at Wonderla and Nrityagram: the real ones are not on the map.
            </li>
            <li>
              Street trees are planted by a rule along real streets, because nobody has mapped them
              all. Trees in parks stand inside the real parks, but not one by one.
            </li>
            <li>
              Cars, autos, scooters and goods carriers are there for company. They don’t show real
              traffic.
            </li>
            <li>
              When you follow something, or look at a place, the houses in front of it go down into
              the ground so that you can see it. They come back up behind you.
            </li>
            <li>
              Travel times by road and on foot are estimates. Auto fares follow the meter rates of
              August 2025.
            </li>
            <li>
              The mist at Nandi Hills comes every cool morning here. On the real hill you need some
              luck.
            </li>
          </ul>
        </section>

        <section>
          <h2>How it works</h2>
          <p>
            The site is made with Next.js, React and TypeScript, and the city with Three.js and its
            own shaders. The whole map of 645 squares is packed into about 10 MB. Your browser loads
            only the squares near the camera, and the picture lowers its own detail on a slower
            phone. Nothing here calls a paid map service, and there are no trackers and no cookies.
            The code is <a href={site.repo}>on GitHub</a>, with the scripts that turn the open data
            into the city.
          </p>
          <p>
            It was made by Srini, a frontend developer in Jyothi Nagar, Bengaluru, together with
            Claude. Found a mistake? <a href={`${site.repo}/issues`}>Say so on GitHub</a>.
          </p>
        </section>

        <section>
          <h2>Data and licences</h2>
          <ul className="plainlist">
            <li>
              Map: © OpenStreetMap contributors,{' '}
              <a href="https://opendatacommons.org/licenses/odbl/">Open Database Licence</a>. The
              packed files in <code>public/data</code> are made from it and carry the same licence.
            </li>
            <li>
              Metro and bus timetables: the open GTFS datasets by Vivek Matthew (Vonter) for{' '}
              <a href="https://github.com/Vonter/bmrcl-gtfs">BMRCL</a> and{' '}
              <a href="https://github.com/Vonter/bmtc-gtfs">BMTC</a>, Open Database Licence.
            </li>
            <li>
              Heights: <a href="https://registry.opendata.aws/terrain-tiles/">Terrain Tiles</a> on
              AWS, from SRTM data courtesy of the U.S. Geological Survey.
            </li>
            <li>
              Weather: <a href="https://open-meteo.com/">Open-Meteo</a>,{' '}
              <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.
            </li>
            <li>
              Type: <a href="https://github.com/EkType/Anek">Anek</a> by Ek Type and{' '}
              <a href="https://github.com/TiroTypeworks/Indigo">Tiro Kannada</a> by Tiro Typeworks,
              SIL Open Font Licence.
            </li>
          </ul>
        </section>

        <section id="photos">
          <h2>Photos</h2>
          <p>
            All photos are from Wikimedia Commons, used under the licence named with each one. They
            were made smaller, and nothing else was changed.
          </p>
          <ul className="credits">
            {Object.entries(photos).map(([id, p]) => (
              <li key={id}>
                <Link href={`/places/${id}` as Route}>{name.get(id)}</Link>:{' '}
                <a href={p.page}>photo</a> by {p.by}, <a href={p.licenceUrl}>{p.licence}</a>
              </li>
            ))}
          </ul>
        </section>
      </main>
      <Footer />
    </>
  );
}
