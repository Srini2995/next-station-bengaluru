import { describe, expect, it } from 'vitest';
import { places } from '@/content/places';
import { kmText, minutesText, nextTrain, planTrip } from '@/lib/trip';

const spot = (id: string) => {
  const p = places.find((x) => x.id === id)!;
  return { name: p.name, at: p.at };
};
// A Tuesday at 11:00 in Bengaluru.
const tuesday = Date.UTC(2027, 0, 5, 5, 30);

describe('trips', () => {
  it('takes the Green Line from the market to Lalbagh', () => {
    const trip = planTrip(spot('kr-market'), spot('lalbagh'), tuesday);
    expect(trip.metro!.legs).toHaveLength(1);
    expect(trip.metro!.legs[0]!.line).toBe('green');
    expect(trip.metro!.to.name).toBe('Lalbagh');
  });

  it('changes lines for Electronic City', () => {
    const trip = planTrip(spot('vidhana-soudha'), spot('electronic-city'), tuesday);
    expect(trip.metro!.legs.map((l) => l.line)).toEqual(['purple', 'green', 'yellow']);
    expect(trip.metro!.fare).toBeGreaterThanOrEqual(60);
    expect(trip.metro!.minutes).toBeGreaterThan(50);
    expect(trip.metro!.minutes).toBeLessThan(110);
  });

  it('offers no metro to Nandi Hills, which has none', () => {
    expect(planTrip(spot('vidhana-soudha'), spot('nandi-hills'), tuesday).metro).toBeNull();
  });

  it('finds the next train at a platform, and none late at night', () => {
    const [first, second] = nextTrain('purple', 'VDSA', 'WHTM', tuesday, 2);
    expect(first!).toBeGreaterThanOrEqual(11 * 3600);
    expect(first!).toBeLessThan(11.3 * 3600);
    expect(second!).toBeGreaterThan(first!);
    // 2:30 am
    expect(nextTrain('purple', 'VDSA', 'WHTM', Date.UTC(2027, 0, 4, 21, 0))[0]!).toBeGreaterThan(
      4.5 * 3600,
    );
  });

  it('writes distances and times the way people say them', () => {
    expect(kmText(432)).toBe('430 m');
    expect(kmText(2340)).toBe('2.3 km');
    expect(kmText(14_600)).toBe('15 km');
    expect(minutesText(45)).toBe('45 min');
    expect(minutesText(60)).toBe('1 h');
    expect(minutesText(95)).toBe('1 h 35 min');
  });
});

describe('places', () => {
  it('have a unique id, a source and words of a sensible length', () => {
    expect(new Set(places.map((p) => p.id)).size).toBe(places.length);
    for (const p of places) {
      expect(p.sources.length, p.id).toBeGreaterThan(0);
      expect(p.line.length, p.id).toBeLessThan(150);
      expect(/[\u0C80-\u0CFF]/.test(p.kn), p.id).toBe(true);
    }
    // Hours and prices need an official page behind them.
    expect(places.filter((p) => (p.hours || p.cost) && !p.official)).toEqual([]);
  });
});
