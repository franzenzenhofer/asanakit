import { describe, expect, test } from 'vitest';
import { arcsWhere, middleOf, sharedArcs, WHOLE_TURN } from './arc.js';

describe('the rolls that two arcs share', () => {
  test('are found across the end of the circle, and at both ends of an arc that goes most of the way round', () => {
    expect(sharedArcs({ from: 170, length: 40 }, { from: -170, length: 5 })).toEqual([{ from: 190, length: 5 }]);
    expect(sharedArcs({ from: 0, length: 300 }, { from: 280, length: 100 })).toEqual([{ from: 0, length: 20 }, { from: 280, length: 20 }]);
  });

  test('are none for arcs that lie apart, and one roll for an arc and its end', () => {
    expect(sharedArcs({ from: 0, length: 10 }, { from: 20, length: 10 })).toEqual([]);
    expect(sharedArcs({ from: 0, length: 10 }, { from: 370, length: 0 })).toEqual([{ from: 10, length: 0 }]);
  });

  test('are all of an arc when the other one is a whole turn', () => {
    expect(sharedArcs({ from: 50, length: 10 }, WHOLE_TURN)).toEqual([{ from: 50, length: 10 }]);
  });
});

test('arcs lie between the rolls where something changes, where it holds', () => {
  expect(arcsWhere([30, 100, -60], (roll) => Math.abs(roll) < 30)).toEqual([{ from: -60, length: 90 }]);
  expect(arcsWhere([], () => true)).toEqual([WHOLE_TURN]);
  expect(arcsWhere([], () => false)).toEqual([]);
  expect(middleOf({ from: 350, length: 20 })).toBe(360);
});
