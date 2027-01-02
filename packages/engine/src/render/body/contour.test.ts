/** The lines of an outlined body, on parts that are made for the test: discs and bars that lie over each other. */
import { describe, expect, test } from 'vitest';
import { dist, type Vec2 } from '../../core/vec2.js';
import { contourLines } from './contour.js';
import { outlineOf } from './convex.js';
import type { BodyPart, Joint, PartId } from './part.js';
import { passageOfRound, type Round } from './round.js';
import { lengthOf, type PartLines } from './strand.js';
import type { Scene } from './visibility.js';

interface Disc {
  readonly x: number;
  readonly depth: number;
  readonly joint?: Joint;
}

const RADIUS = 100;
const CORNERS = 48;
const LINE = 12;

/** A ball at a depth. */
const part = (id: PartId, { x, depth, joint }: Disc): BodyPart => {
  const round: Round = { centre: [x, 0, depth], halfAxes: [[RADIUS, 0, 0], [0, RADIUS, 0], [0, 0, RADIUS]], ball: RADIUS };
  const corners = Array.from({ length: CORNERS }, (_, i): Vec2 => {
    const angle = (2 * Math.PI * (i + 0.5)) / CORNERS;
    return [x + RADIUS * Math.cos(angle), RADIUS * Math.sin(angle)];
  });
  const piece = { ...outlineOf(corners), depths: corners.map(() => depth), rounds: [round], passageAt: passageOfRound(round) };
  return { id, side: 'center', pieces: [piece], joint: joint ?? null };
};

const sceneOf = (...parts: BodyPart[]): Scene => {
  const depthOf = ({ pieces }: BodyPart): number => pieces[0]?.depths[0] ?? 0;
  return { parts, precedence: (a, b) => depthOf(a) - depthOf(b), unit: 1000, line: LINE };
};

const linesOf = (lines: readonly PartLines[], id: PartId): PartLines['strands'] => lines.find((one) => one.part === id)?.strands ?? [];
const ROUND = 2 * Math.PI * RADIUS;

describe('two parts that only lie over each other', () => {
  const lines = contourLines(sceneOf(part('shinL', { x: 0, depth: 0 }), part('shinR', { x: 120, depth: 50 })));

  test('the nearer one has its whole line', () => {
    expect(linesOf(lines, 'shinR').map(lengthOf)).toEqual([expect.closeTo(ROUND, -1)]);
  });

  test('the line of the other one ends under its line, on both sides', () => {
    const [line] = linesOf(lines, 'shinL');
    expect(linesOf(lines, 'shinL')).toHaveLength(1);
    for (const end of [line?.points[0], line?.points.at(-1)]) expect(dist(end as Vec2, [120, 0]) - RADIUS).toBeLessThan(0.5 * LINE);
    expect(line?.points.every((place) => dist(place, [120, 0]) > 0.99 * RADIUS)).toBe(true);
  });
});

describe('two parts that are one body', () => {
  const joint: Joint = { parent: 'thighL', at: [60, 0, 0], way: [1, 0], reach: 300 };
  const lines = contourLines(sceneOf(part('thighL', { x: 0, depth: 0 }), part('shinL', { x: 120, depth: 0, joint })));

  test('have one line round both, and none across the joint', () => {
    for (const [id, other] of [['thighL', 120], ['shinL', 0]] as const) {
      const inside = linesOf(lines, id).flatMap(({ points }) => points.filter((place) => dist(place, [other, 0]) < 0.97 * RADIUS));
      expect(inside, id).toEqual([]);
    }
    expect([...linesOf(lines, 'thighL'), ...linesOf(lines, 'shinL')]).toHaveLength(2);
  });
});

test('a part that is hidden as a whole has no line', () => {
  const lines = contourLines(sceneOf(part('handL', { x: 0, depth: 0 }), part('handR', { x: 0, depth: 50 })));
  expect(linesOf(lines, 'handL')).toEqual([]);
});

test('a mere trace that looks out from under something is no line', () => {
  const lines = contourLines(sceneOf(part('handL', { x: 1, depth: 0 }), part('handR', { x: 0, depth: 50 })));
  expect(linesOf(lines, 'handL')).toEqual([]);
});

describe('an arm that grows out of the trunk', () => {
  const joint: Joint = { parent: 'torso', at: [60, 0, 0], way: [1, 0], reach: 300 };
  const trunk = part('torso', { x: 0, depth: 0 });
  const arm = part('upperArmR', { x: 60, depth: 60, joint });
  const beginningOf = (...parts: BodyPart[]): Vec2[] =>
    linesOf(contourLines(sceneOf(...parts)), 'upperArmR').flatMap(({ points }) => points.filter(([x]) => x < 20));

  test('has no line where it begins', () => {
    expect(beginningOf(trunk, arm)).toEqual([]);
  });

  test('has its line there before the face, where the line round the head ends at it', () => {
    const line = beginningOf(trunk, part('head', { x: -60, depth: 30 }), arm);
    expect(Math.min(...line.map(([x]) => x))).toBeCloseTo(60 - RADIUS, 0);
  });

  test('has none there if the face is behind the trunk', () => {
    expect(beginningOf(part('head', { x: -60, depth: -30 }), trunk, arm)).toEqual([]);
  });
});
