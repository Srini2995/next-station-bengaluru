import { places } from '@/content/places';
import type { City } from '@/engine/city';
import type { Shot } from '@/engine/shot';
import { lineById, stationById } from '@/lib/metro';
import { lightHour, placeShot, stationShot } from '@/lib/view';

/** What `scripts/pictures.mjs` photographs. Loaded only when the address has `?pictures`. */
interface View {
  id: string;
  shot: Shot;
  hour: number;
  lift: number;
  name?: string;
  kn?: string;
  colour?: string;
  /** Share this photo instead of the picture of the city. */
  photo?: string;
}

const line = (id: 'purple' | 'green' | 'yellow' | 'pink', station: string, kn: string): View => ({
  id: `line-${id}`,
  shot: { ...stationShot(stationById.get(station)!), distance: 260 },
  hour: 16.6,
  lift: 0.1,
  name: lineById.get(id)!.name,
  kn,
  colour: lineById.get(id)!.color,
});

const views: View[] = [
  {
    id: 'home',
    shot: { x: 240, z: 420, up: 40, distance: 1750, turn: -26, tilt: 8 },
    hour: 16.7,
    lift: -0.2,
    name: 'Bengaluru',
    kn: 'ಬೆಂಗಳೂರು',
  },
  {
    id: 'explore',
    shot: { x: 260, z: 760, up: 0, distance: 3400, turn: -24, tilt: 31 },
    hour: 16.7,
    lift: 0,
    name: 'Explore the city',
    kn: 'ಊರು ನೋಡಿ',
  },
  {
    id: 'metro',
    shot: { x: 300, z: 2400, up: 0, distance: 21_000, turn: 2, tilt: 56 },
    hour: 19,
    lift: 0.1,
    name: 'Namma Metro',
    kn: 'ನಮ್ಮ ಮೆಟ್ರೋ',
  },
  {
    id: 'places',
    shot: { x: 260, z: 760, up: 0, distance: 3400, turn: -24, tilt: 31 },
    hour: 16.7,
    lift: 0,
    name: `${places.length} places`,
    kn: 'ಊರು ಸುತ್ತೋಣ',
    photo: 'kr-market',
  },
  line('purple', 'HLRU', 'ನೇರಳೆ ಮಾರ್ಗ'),
  line('green', 'LBGH', 'ಹಸಿರು ಮಾರ್ಗ'),
  line('yellow', 'BTML', 'ಹಳದಿ ಮಾರ್ಗ'),
  line('pink', 'HIMU', 'ಗುಲಾಬಿ ಮಾರ್ಗ'),
  ...places.map((p): View => ({
    id: p.id,
    shot: placeShot(p),
    hour: p.id === 'nandi-hills' ? 7 : lightHour(placeShot(p).turn),
    lift: 0.1,
    name: p.name,
    kn: p.kn,
    ...(p.photo ? { photo: p.id } : {}),
  })),
];

export function expose(city: City) {
  city.instant = true;
  city.clear = true;
  Object.assign(globalThis, {
    city,
    cityViews: () => views,
    cityPose: (v: View) => {
      city.leave();
      city.shift.x = 0;
      city.shift.y = v.lift;
      city.setTime(v.hour * 3600);
      city.setShot(v.shot, true);
    },
    cityReady: () => city.settled(),
  });
}
