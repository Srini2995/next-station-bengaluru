import landmarks from '@/content/landmarks.json';
import type { Shot } from '@/engine/shot';
import type { Place } from '@/content/places';
import { toXZ } from './geo';
import { lineById, type Station } from './metro';

const models = new Map(landmarks.map((l) => [l.id, l.at as [number, number]]));

/** The middle of a place in the 3D city: its model when it has one, or else its point on the map. */
export function middleOf(place: Pick<Place, 'id' | 'at'>) {
  const model = models.get(place.id);
  return model ? { x: model[0], z: model[1] } : toXZ(place.at[0], place.at[1]);
}

/** How the camera looks at a place. On a tall screen it stands further back. */
export function placeShot(place: Pick<Place, 'id' | 'at' | 'view'>, tall = false): Shot {
  const v = place.view ?? {};
  return {
    ...middleOf(place),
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

/** The name board that stands on a place in the 3D city. */
export const placePin = (p: Pick<Place, 'id' | 'at' | 'name' | 'kn' | 'view'>) => ({
  id: p.id,
  name: p.name,
  kn: p.kn,
  kind: 'place' as const,
  up: Math.max(14, Math.min(70, (p.view?.up ?? 5) * 2.6)),
  ...middleOf(p),
});

export const stationPin = (
  s: Pick<Station, 'id' | 'name' | 'kn' | 'lat' | 'lon' | 'level' | 'lines'>,
) => ({
  id: `m:${s.id}`,
  name: s.name,
  kn: s.kn,
  kind: 'station' as const,
  colour: lineById.get(s.lines[0]!)!.color,
  up: s.level === 'elevated' ? 22 : 5,
  ...toXZ(s.lat, s.lon),
});
