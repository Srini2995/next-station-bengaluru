import type { Metadata, Route } from 'next';
import Link from 'next/link';
import { Footer } from '@/components/chrome/footer';
import { Live } from '@/components/journey/live';
import { FareFinder } from '@/components/metro/fare-finder';
import { Board } from '@/components/ui/board';
import { PlaceView } from '@/components/world/place-view';
import { Still } from '@/components/world/still';
import type { Shot } from '@/engine/shot';
import { clockText } from '@/lib/clock';
import {
  lineById,
  lines,
  patterns,
  slugOf,
  startsOf,
  stationById,
  stations,
  TIMETABLE_DATE,
  type LineId,
  type ServiceId,
} from '@/lib/metro';

export const metadata: Metadata = {
  title: 'Namma Metro: lines, live trains, fares and all 88 stations',
  description:
    'The Purple, Green, Yellow and Pink lines of Bengaluru’s metro: how many trains are out now, first and last trains, a fare finder, and a page for every station.',
  alternates: { canonical: '/metro' },
  openGraph: {
    url: '/metro',
    images: [
      {
        url: '/share/metro.jpg',
        width: 1200,
        height: 630,
        alt: 'The four metro lines glowing over Bengaluru at night',
      },
    ],
  },
};

const SHOT: Shot = { x: 300, z: 2400, up: 0, distance: 21_000, turn: 2, tilt: 56 };
const kn: Record<LineId, string> = {
  purple: 'ನೇರಳೆ ಮಾರ್ಗ',
  green: 'ಹಸಿರು ಮಾರ್ಗ',
  yellow: 'ಹಳದಿ ಮಾರ್ಗ',
  pink: 'ಗುಲಾಬಿ ಮಾರ್ಗ',
};
const days: [ServiceId, string][] = [
  ['monday', 'Monday'],
  ['weekday', 'Tuesday to Saturday'],
  ['sunday', 'Sunday'],
];

/** First and last departure from each end of a line. */
function ends(line: LineId, service: ServiceId) {
  const all = lineById.get(line)!.stations;
  return [all[0]!, all.at(-1)!].map((id) => {
    const index = stations.findIndex((s) => s.id === id);
    const times = patterns
      .flatMap((p, i) => (p.line === line && p.stops[0] === index ? [...startsOf(service, i)] : []))
      .toSorted((a, b) => a - b);
    return { name: stationById.get(id)!.name, first: times[0]!, last: times.at(-1)! };
  });
}

const date = new Date(`${TIMETABLE_DATE}T00:00:00Z`).toLocaleDateString('en-IN', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

export default function MetroPage() {
  return (
    <>
      <main id="main" className="about-place">
        <div className="look-wrap">
          <Still id="metro" eager />
          <PlaceView shot={SHOT} />
          <Board as="h1" size="l" kn="ನಮ್ಮ ಮೆಟ್ರೋ" name="Namma Metro" />
        </div>
        <div className="sheet sheet-metro">
          <div className="sheet-main">
            <p className="lead">
              “Namma” means “our”. Four lines, {stations.length} stations and about a hundred
              kilometres of track, and it’s still growing.
            </p>
          </div>
          <aside className="now-out" aria-label="Running now">
            <Live />
          </aside>
          <section className="full">
            <h2>What does it cost?</h2>
            <FareFinder />
          </section>
          {lines.map((line) => {
            const list = line.stations.map((id) => stationById.get(id)!);
            return (
              <section
                key={line.id}
                id={line.id}
                className="full line"
                style={{ '--c': line.color } as React.CSSProperties}
              >
                <h2>
                  <i aria-hidden="true" />
                  <span lang="kn">{kn[line.id]}</span> <span>{line.name}</span>
                </h2>
                <p>
                  {list[0]!.name} to {list.at(-1)!.name}, {line.km.toFixed(1)} km, {list.length}{' '}
                  stations.{' '}
                  <Link href={`/explore?ride=metro&line=${line.id}` as Route}>Ride it in 3D</Link>
                </p>
                <ol className="stations">
                  {list.map((s) => {
                    const others = s.lines.filter((l) => l !== line.id);
                    return (
                      <li key={s.id} data-level={s.level}>
                        <Link href={`/metro/${slugOf(s)}` as Route}>
                          <span>{s.name}</span> <span lang="kn">{s.kn}</span>
                        </Link>
                        {others.length > 0 ? (
                          <small>
                            Change here for the{' '}
                            {others.map((l) => lineById.get(l)!.name).join(' and ')}
                          </small>
                        ) : null}
                      </li>
                    );
                  })}
                </ol>
                <div className="scroll">
                  <table className="times">
                    <caption className="hush">First and last trains on the {line.name}</caption>
                    <thead>
                      <tr>
                        <th scope="col">First and last trains</th>
                        {days.map(([id, name]) => (
                          <th key={id} scope="col">
                            {name}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {[0, 1].map((side) => (
                        <tr key={side}>
                          <th scope="row">From {ends(line.id, 'weekday')[side]!.name}</th>
                          {days.map(([id]) => {
                            const e = ends(line.id, id)[side]!;
                            return (
                              <td key={id}>
                                {clockText(e.first)}, {clockText(e.last)}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            );
          })}
          <p className="full sources">
            The timetable is the public dataset of {date}. Trains start early on Mondays and late on
            Sundays, and holidays have a timetable of their own. For changes and delays, see{' '}
            <a href="https://english.bmrc.co.in/">bmrc.co.in</a>.
          </p>
        </div>
      </main>
      <Footer />
    </>
  );
}
