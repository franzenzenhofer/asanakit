import { expect, test } from 'vitest';
import { dist, type Vec2 } from '../../core/vec2.js';
import { roundedCrotch } from './crotch.js';
import type { PartLines, Strand } from './strand.js';
import type { Scene } from './visibility.js';

const SCENE: Scene = { parts: [], precedence: () => 0, unit: 1000, line: 12 };
const strand = (...points: Vec2[]): Strand => ({ points, creases: points.slice(1).map(() => false) });
/** Two thighs that hang down, and the lower edge of the trunk between them. */
const box = (thigh: number): PartLines[] => [
  { part: 'torso', strands: [strand([100, 0], [0, 0])] },
  { part: 'thighL', strands: [strand([100, thigh], [100, 0])] },
  { part: 'thighR', strands: [strand([0, 0], [0, thigh])] },
];

test('the edge between two thighs becomes an arch that leaves each of them in its own direction', () => {
  const lines = roundedCrotch(box(300), SCENE);
  const arch = lines[0]?.strands[0]?.points ?? [];
  const [left, right] = [lines[1]?.strands[0]?.points.at(-1), lines[2]?.strands[0]?.points[0]] as [Vec2, Vec2];
  expect([arch[0], arch.at(-1)]).toEqual([left, right]);
  expect(left[1]).toBeGreaterThan(40);
  // No place of it is at a corner of the box any more.
  for (const corner of [[0, 0], [100, 0]] as Vec2[]) expect(Math.min(...arch.map((place) => dist(place, corner)))).toBeGreaterThan(10);
});

test('a thigh of which hardly anything is seen gives nothing to an arch', () => {
  expect(roundedCrotch(box(20), SCENE)).toEqual(box(20));
});
