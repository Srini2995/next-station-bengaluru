import type { Shot } from '@/engine/shot';
import type { Place } from '@/content/places';
import { toXZ } from './geo';
import type { Station } from './metro';

/** How the camera looks at a place. On a tall screen it stands further back. */
export function placeShot(place: Pick<Place, 'at' | 'view'>, tall = false): Shot {
  const v = place.view ?? {};
  return {
    ...toXZ(place.at[0], place.at[1]),
    up: v.up ?? 2,
    distance: (v.distance ?? 300) * (tall ? 1.4 : 1),
    turn: v.turn ?? 20,
    tilt: v.tilt ?? 24,
  };
}

export function stationShot(station: Pick<Station, 'lat' | 'lon' | 'level'>, tall = false): Shot {
  return {
    ...toXZ(station.lat, station.lon),
    up: station.level === 'elevated' ? 10 : 2,
    distance: (station.level === 'underground' ? 420 : 300) * (tall ? 1.4 : 1),
    turn: 24,
    tilt: station.level === 'underground' ? 34 : 24,
  };
}

/** The hour when the side you look at is in the sun: morning or afternoon. */
export function lightHour(turn: number) {
  const gap = (azimuth: number) => Math.abs(((((azimuth - turn - 180) % 360) + 540) % 360) - 180);
  return gap(118) < gap(242) ? 8.4 : 16.5;
}
