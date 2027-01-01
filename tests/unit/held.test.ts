import { expect, test } from 'vitest';
import { Held } from '@/lib/held';

test('a quick tap is still there for the next frames, then it ends', () => {
  const held = new Held();
  held.press('ArrowUp', 0);
  held.lift('ArrowUp');
  expect(held.has('ArrowUp')).toBe(true);
  held.settle(16);
  expect(held.has('ArrowUp')).toBe(true);
  held.settle(140);
  expect(held.size).toBe(0);
});

test('on a slow computer a tap gets one whole frame', () => {
  const held = new Held();
  held.press('ArrowUp', 0);
  held.lift('ArrowUp');
  held.settle(400);
  expect(held.has('ArrowUp')).toBe(true);
  held.settle(800);
  expect(held.size).toBe(0);
});

test('a key that is down stays until it is let go', () => {
  const held = new Held();
  held.press('ArrowUp', 0);
  held.settle(1000);
  held.press('ArrowUp', 1010);
  held.settle(5000);
  expect(held.has('ArrowUp')).toBe(true);
  held.lift('ArrowUp');
  held.settle(5016);
  expect(held.size).toBe(0);
});
