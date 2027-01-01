import { describe, expect, test } from 'vitest';
import type { Vec2 } from '../../core/vec2.js';
import { outlineOf } from './convex.js';
import { withoutCrowds } from './crowd.js';
import type { BodyPart, PartId } from './part.js';
import type { PartLines } from './strand.js';
import type { Scene } from './visibility.js';

const LINE = 10;
const ORDER: readonly PartId[] = ['thighL', 'torso', 'thighR', 'shinR', 'footR'];
const PARENTS: Partial<Record<PartId, PartId>> = { thighR: 'torso', shinR: 'thighR', footR: 'shinR', thighL: 'torso' };

/** Something wide behind everything, so that no line is at the edge of the body. */
const SHEET: BodyPart['pieces'][number] = {
  ...outlineOf([[-500, -500], [500, -500], [500, 500], [-500, 500]]), depths: [0, 0, 0, 0], rounds: [], passageAt: () => null,
};

/** Only the order of the parts, their joints and their sides count. */
const partOf = (id: PartId): BodyPart => {
  const parent = PARENTS[id];
  return { id, side: id === 'thighL' ? 'left' : 'right', pieces: id === 'thighL' ? [SHEET] : [], joint: parent === undefined ? null : { parent, at: [0, 0, 0], way: [0, 1], reach: 0 } };
};

const SCENE: Scene = { parts: ORDER.map(partOf), precedence: (a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id), unit: 1000, line: LINE };
const upright = (part: PartId, x: number, length = 100): PartLines => ({ part, strands: [{ points: [[x, 0], [x, length]], creases: [false] }] });
const linesLeft = (lines: readonly PartLines[], scene = SCENE): PartId[] => withoutCrowds(lines, scene).filter(({ strands }) => strands.length > 0).map(({ part }) => part);

describe('lines of one limb that run beside each other', () => {
  test('give way to the nearest where less than most of a line of white is between them', () => {
    expect(linesLeft([upright('thighR', 0), upright('shinR', 7)])).toEqual(['shinR']);
    expect(linesLeft([upright('thighR', 0), upright('shinR', 15)])).toEqual(['shinR']);
    expect(linesLeft([upright('thighR', 0), upright('shinR', 19)])).toEqual(['thighR', 'shinR']);
  });

  test('give way between two others that leave no room for a third', () => {
    expect(linesLeft([upright('thighR', 19), upright('shinR', 0), upright('footR', 38)])).toEqual(['shinR', 'footR']);
  });

  test('give way at the edge of the body too, for the nearer line is the edge then', () => {
    const scene: Scene = { ...SCENE, parts: SCENE.parts.map((part) => ({ ...part, pieces: [] })) };
    expect(linesLeft([upright('thighR', 0), upright('shinR', 15)], scene)).toEqual(['shinR']);
    expect(linesLeft([upright('thighR', 19), upright('shinR', 0), upright('footR', 38)], scene)).toEqual(['thighR', 'shinR', 'footR']);
  });

  test('give way only as far as the other runs, and close over its end', () => {
    const [thigh] = withoutCrowds([upright('thighR', 0, 200), upright('shinR', 7)], SCENE);
    const [from, next, to] = [thigh?.strands[0]?.points[0], thigh?.strands[0]?.points[1], thigh?.strands[0]?.points.at(-1)] as [Vec2, Vec2, Vec2];
    expect(thigh?.strands).toHaveLength(1);
    expect(from[0]).toBe(7);
    expect(from[1]).toBeGreaterThan(70);
    expect(next[0]).toBe(0);
    expect(next[1]).toBeLessThan(115);
    expect(to).toEqual([0, 200]);
  });

  test('stay whole where they meet for a moment only', () => {
    const [thigh] = withoutCrowds([upright('thighR', 0, 200), { part: 'shinR', strands: [{ points: [[7, 90], [7, 110]], creases: [false] }] }], SCENE);
    expect(thigh?.strands).toEqual(upright('thighR', 0, 200).strands);
  });

  test('never give way to one that gives way itself', () => {
    expect(linesLeft([upright('torso', 0), upright('thighR', 15), upright('shinR', 30)])).toEqual(['torso', 'shinR']);
  });

  test('stay beside the own foot, which is too small to lose a line', () => {
    expect(linesLeft([upright('shinR', 0), upright('footR', 15)])).toEqual(['shinR', 'footR']);
  });
});

describe('the lines of two sides', () => {
  test('stay beside each other, for grey beside black is no thick line', () => {
    expect(linesLeft([upright('thighL', 0), upright('shinR', 7)])).toEqual(['thighL', 'shinR']);
  });

  test('give way to the trunk on the left as on the right', () => {
    expect(linesLeft([upright('thighL', 0), upright('torso', 12)])).toEqual(['torso']);
  });
});
