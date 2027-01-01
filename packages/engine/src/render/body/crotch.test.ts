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

test('where a shin hides one of the thighs, the side that is seen is rounded all the same', () => {
  const [trunk, thigh] = box(300) as [PartLines, PartLines];
  const shin: PartLines = { part: 'shinR', strands: [strand([2, -100], [2, 300])] };
  const edge = roundedCrotch([trunk, thigh, shin], SCENE)[0]?.strands[0]?.points ?? [];
  expect(edge.at(-1)).toEqual([0, 0]);
  expect(Math.min(...edge.map((place) => dist(place, [100, 0])))).toBeGreaterThan(10);
  expect(roundedCrotch([trunk, thigh], SCENE)).toEqual([trunk, thigh]);
});

test('the seat that goes on into the back of both thighs stays as it is', () => {
  const seat: PartLines[] = [
    { part: 'torso', strands: [strand([100, 0], [90, 30], [10, 30], [0, 0])] },
    { part: 'thighL', strands: [strand([90, -300], [100, 0])] },
    { part: 'thighR', strands: [strand([0, 0], [10, -300])] },
  ];
  expect(roundedCrotch(seat, SCENE)).toEqual(seat);
});

test('a round seat is no corner, although its first step looks like one', () => {
  const seat: PartLines[] = [
    { part: 'torso', strands: [strand([100, 0], [0, 0])] },
    { part: 'thighL', strands: [strand([180, -300], [140, -40], [120, -10], [102, 1], [100, 0])] },
    { part: 'thighR', strands: [strand([0, 0], [-2, 1], [-20, -10], [-40, -40], [-80, -300])] },
  ];
  expect(roundedCrotch(seat, SCENE)).toEqual(seat);
});

test('beside a leg that goes straight on from the edge the other one has its arch', () => {
  const lifted: PartLines[] = [
    { part: 'torso', strands: [strand([100, 0], [0, 0])] },
    { part: 'thighL', strands: [strand([100, 300], [100, 0])] },
    { part: 'thighR', strands: [strand([0, 0], [-300, 0])] },
  ];
  const edge = roundedCrotch(lifted, SCENE)[0]?.strands[0]?.points ?? [];
  expect(edge.at(-1)).toEqual([0, 0]);
  expect(Math.min(...edge.map((place) => dist(place, [100, 0])))).toBeGreaterThan(10);
});
