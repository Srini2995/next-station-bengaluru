import { places, type Place } from '@/content/places';
import { toXZ } from './geo';
import { lineById, stations, type LineId, type Station } from './metro';
import type { Spot } from './trip';
import { middleOf } from './view';

/** Everything you can search for: places, then metro stations. Ids of stations start with "m:". */
export interface Target extends Spot {
  id: string;
  kn: string;
  kind: 'place' | 'station';
  note: string;
  lines?: LineId[];
  x: number;
  z: number;
}

const ofPlace = (p: Place): Target => ({
  id: p.id,
  name: p.name,
  kn: p.kn,
  kind: 'place',
  note: p.since ?? '',
  at: p.at,
  ...middleOf(p),
});
const ofStation = (s: Station): Target => ({
  id: `m:${s.id}`,
  name: `${s.name} metro`,
  kn: s.kn,
  kind: 'station',
  note: s.lines.map((l) => lineById.get(l)!.name).join(', '),
  lines: s.lines,
  at: [s.lat, s.lon],
  station: s.id,
  ...toXZ(s.lat, s.lon),
});

export const targets: readonly Target[] = [...places.map(ofPlace), ...stations.map(ofStation)];
export const targetById = new Map(targets.map((t) => [t.id, t]));
export const placeById = new Map(places.map((p) => [p.id, p]));

const plain = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replaceAll(/[\u0300-\u036f’'.]/g, '');

/** Other names people type. */
const also: Record<string, string> = {
  'kr-market': 'city market krishnarajendra flower',
  'vidhana-soudha': 'assembly legislature',
  'high-court': 'high court attara kacheri',
  'bangalore-palace': 'bangalore palace',
  lalbagh: 'lalbagh botanical garden glass house',
  'halasuru-lake': 'ulsoor lake',
  'someshwara-temple': 'ulsoor temple',
  'chinnaswamy-stadium': 'cricket rcb ground',
  'bull-temple': 'dodda basavana gudi basavanagudi nandi',
  airport: 'kia blr kempegowda international',
  mtr: 'mtr mavalli tiffin room',
  ctr: 'central tiffin room shri sagar benne dosa',
  'lok-bhavan': 'raj bhavan governor residency',
  'kempegowda-bus-station': 'kbs kempegowda bus stand terminus',
  smvt: 'sir m visvesvaraya terminal baiyappanahalli railway station',
  'cantonment-station': 'cant railway station dandu',
  'kanteerava-stadium': 'sampangi sree kanteerava',
  'yelahanka-air-base': 'aero india air show air force station',
  shivoham: 'kemp fort shiva statue',
  'dharmaraya-temple': 'karaga',
  'jamia-masjid': 'jumma mosque city market',
  'art-of-living': 'vishalakshi mantap ashram sri sri',
  'chowdiah-hall': 'violin concert',
  malleshwaram: 'malleswaram 8th cross market',
  chickpet: 'chikpet chickpete pete silk saree',
  hesaraghatta: 'hessarghatta hesarghatta',
  koramangala: 'forum mall nexus',
  'dodda-ganesha': 'ganapathi basavanagudi',
  'electronic-city': 'electronics city infosys',
  itpl: 'whitefield tech park',
  'city-railway-station': 'ksr sbc majestic railway',
  bannerghatta: 'zoo safari',
  'm:KGWA': 'kempegowda',
};

const words = targets.map((t) => ({ t, text: plain(`${t.name} ${also[t.id] ?? ''}`), kn: t.kn }));

/** Best matches first: names that start with what was typed, then names that contain it. */
export function search(query: string, limit = 8): Target[] {
  const q = plain(query.trim());
  if (!q) return [];
  return words
    .map(({ t, text, kn }) => {
      const i = text.indexOf(q);
      const score = kn.includes(query.trim())
        ? 1
        : i === 0
          ? 4
          : i > 0 && text[i - 1] === ' '
            ? 3
            : i > 0 && q.length > 2
              ? 1
              : 0;
      return { t, score: score === 0 ? 0 : score + (t.kind === 'place' ? 0.5 : 0) };
    })
    .filter((x) => x.score > 0)
    .toSorted((a, b) => b.score - a.score || a.t.name.length - b.t.name.length)
    .slice(0, limit)
    .map((x) => x.t);
}
