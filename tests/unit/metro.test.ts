import { describe, expect, it } from 'vitest';
import { cityTime, clockText } from '@/lib/clock';
import { autoFare } from '@/lib/fares';
import {
  departuresFrom,
  ease,
  fare,
  lines,
  patterns,
  serviceOn,
  stationBySlug,
  stations,
  trainsAt,
} from '@/lib/metro';
import { metroRoute } from '@/lib/route';
import { sunAt, sunTimes } from '@/lib/sun';

const at = (iso: string) => cityTime(Date.parse(`${iso}+05:30`));
const id = (slug: string) => stationBySlug.get(slug)!.id;

describe('the city clock', () => {
  it('is always Indian time', () => {
    const t = cityTime(Date.UTC(2027, 0, 1, 20, 0, 0));
    expect([t.year, t.month, t.day, t.weekday, t.seconds]).toEqual([2027, 1, 2, 6, 1.5 * 3600]);
  });
  it('reads times after midnight', () => {
    expect(clockText(25 * 3600 + 600)).toBe('1:10 am');
    expect(clockText(12 * 3600)).toBe('12:00 pm');
  });
});

describe('the sun over Bengaluru', () => {
  it('rises and sets when the almanac says', () => {
    // 1 January: about 6:42 am and 6:05 pm. 21 June: about 5:54 am and 6:48 pm.
    const jan = sunTimes(Date.parse('2027-01-01T12:00+05:30'));
    expect(jan.rise / 60).toBeCloseTo(6 * 60 + 41, -1);
    expect(jan.set / 60).toBeCloseTo(18 * 60 + 4, -1);
    const jun = sunTimes(Date.parse('2027-06-21T12:00+05:30'));
    expect(jun.rise / 60).toBeCloseTo(5 * 60 + 54, -1);
    expect(jun.set / 60).toBeCloseTo(18 * 60 + 48, -1);
  });
  it('is in the east in the morning and nearly overhead in April', () => {
    expect(sunAt(Date.parse('2027-03-20T08:00+05:30')).azimuth).toBeCloseTo(95, -1);
    expect(sunAt(Date.parse('2027-04-24T12:18+05:30')).altitude).toBeGreaterThan(89);
  });
});

describe('the metro', () => {
  it('has the four open lines and 88 stations', () => {
    expect(lines.map((l) => [l.id, l.stations.length])).toEqual([
      ['purple', 37],
      ['green', 32],
      ['yellow', 16],
      ['pink', 6],
    ]);
    expect(stations).toHaveLength(88);
    expect(new Set(stations.map((s) => s.name)).size).toBe(88);
    expect(stations.every((s) => s.kn.length > 1)).toBe(true);
  });

  it('runs the right timetable for the day', () => {
    expect(serviceOn(at('2027-01-01T10:00'))).toBe('weekday');
    expect(serviceOn(at('2027-01-04T10:00'))).toBe('monday');
    expect(serviceOn(at('2027-01-03T10:00'))).toBe('sunday');
    expect(serviceOn(at('2027-01-26T10:00'))).toBe('holiday');
  });

  it('has trains out in the day and none in the dead of night', () => {
    expect(trainsAt(at('2027-01-01T09:30')).length).toBeGreaterThan(50);
    expect(trainsAt(at('2027-01-01T03:00'))).toHaveLength(0);
  });

  it('keeps every train on its line, moving forward', () => {
    const noon = trainsAt(at('2027-01-01T12:00:00'));
    const later = new Map(trainsAt(at('2027-01-01T12:00:20')).map((t) => [t.key, t]));
    for (const train of noon) expect(train.at).toBeLessThan(patterns[train.pattern]!.stops.length);
    const both = noon.filter((t) => later.has(t.key));
    expect(both.length).toBeGreaterThan(20);
    for (const train of both) {
      const next = later.get(train.key)!;
      expect(next.at + next.along).toBeGreaterThanOrEqual(train.at + train.along);
    }
  });

  it('speeds up and brakes', () => {
    expect(ease(0, 100, 1200)).toBe(0);
    expect(ease(100, 100, 1200)).toBeCloseTo(1);
    expect(ease(50, 100, 1200)).toBeCloseTo(0.5);
    expect(ease(10, 100, 1200)).toBeLessThan(0.1);
  });

  it('knows the fares', () => {
    expect(fare(id('mg-road'), id('mg-road'))).toBe(0);
    expect(fare(id('mg-road'), id('trinity'))).toBe(10);
    expect(fare(id('whitefield'), id('challaghatta'))).toBe(90);
    expect(fare(id('challaghatta'), id('whitefield'))).toBe(90);
  });

  it('lists departures in order', () => {
    const list = departuresFrom(id('mg-road'), 'weekday');
    expect(list.length).toBeGreaterThan(300);
    expect(list.every((d, i) => i === 0 || d.time >= list[i - 1]!.time)).toBe(true);
    expect(list[0]!.time).toBeLessThan(6 * 3600);
  });
});

describe('the route planner', () => {
  it('stays on one line when it can', () => {
    const r = metroRoute(id('mg-road'), id('indiranagar'))!;
    expect(r.legs).toHaveLength(1);
    expect(r.legs[0]!.stops).toHaveLength(4);
  });
  it('changes at Majestic for Lalbagh', () => {
    const r = metroRoute(id('mg-road'), id('lalbagh'))!;
    expect(r.legs.map((l) => l.line)).toEqual(['purple', 'green']);
    expect(r.legs[0]!.stops.at(-1)).toBe(id('majestic'));
  });
  it('reaches the Pink Line through the Yellow Line', () => {
    const r = metroRoute(id('majestic'), id('hulimavu'))!;
    expect(r.legs.map((l) => l.line)).toEqual(['green', 'yellow', 'pink']);
  });
});

describe('auto fares', () => {
  it('follow the official rate', () => {
    expect(autoFare(1500, 12 * 3600)).toBe(36);
    expect(autoFare(7000, 12 * 3600)).toBe(126);
    expect(autoFare(7000, 23 * 3600)).toBe(189);
  });
});
