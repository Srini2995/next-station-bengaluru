import { places } from '@/content/places';
import { lines, slugOf, stationById, stations } from '@/lib/metro';
import { absolute, site } from '@/lib/site';

export const dynamic = 'force-static';

export function GET() {
  const text = `# ${site.name} (${site.kn})

> ${site.description}

Facts about places come from the sources listed on each page. Metro times come from a public timetable dataset, not from live tracking.

## Main pages

- [Journey](${absolute('/')}): one day in the city, from sunrise at Nandi Hills to night
- [Explore](${absolute('/explore')}): the 3D map, with rides by metro, bus, auto, car and on foot
- [Places](${absolute('/places')}): ${places.length} places with history, hours and how to get there
- [Metro](${absolute('/metro')}): ${lines.map((l) => l.name).join(', ')}, fares and times
- [How it was built](${absolute('/about')}): data, licences and what is estimated

## Places

${places.map((p) => `- [${p.name}](${absolute(`/places/${p.id}`)}): ${p.line}`).join('\n')}

## Metro stations

${lines
  .map(
    (l) =>
      `- ${l.name}: ${l.stations
        .map((id) => stationById.get(id)!)
        .map((s) => `[${s.name}](${absolute(`/metro/${slugOf(s)}`)})`)
        .join(', ')}`,
  )
  .join('\n')}

${stations.length} stations in all.
`;
  return new Response(text, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
