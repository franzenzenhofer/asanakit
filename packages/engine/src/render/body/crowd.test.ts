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

/** Only the order of the parts and their joints count. */
const partOf = (id: PartId): BodyPart => {
  const parent = PARENTS[id];
  return { id, side: 'right', pieces: id === 'thighL' ? [SHEET] : [], joint: parent === undefined ? null : { parent, at: [0, 0, 0], way: [0, 1], reach: 0 } };
};

const SCENE: Scene = { parts: ORDER.map(partOf), precedence: (a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id), unit: 1000, line: LINE };
const upright = (part: PartId, x: number, length = 100): PartLines => ({ part, strands: [{ points: [[x, 0], [x, length]], creases: [false] }] });
const linesLeft = (lines: readonly PartLines[], scene = SCENE): PartId[] => withoutCrowds(lines, scene).filter(({ strands }) => strands.length > 0).map(({ part }) => part);

describe('lines of one limb that run beside each other', () => {
  test('give way to the nearest where they touch', () => {
    expect(linesLeft([upright('thighR', 0), upright('shinR', 7)])).toEqual(['shinR']);
    expect(linesLeft([upright('thighR', 0), upright('shinR', 15)])).toEqual(['thighR', 'shinR']);
  });

  test('give way between two others that leave no room for a third', () => {
    expect(linesLeft([upright('thighR', 15), upright('shinR', 0), upright('footR', 30)])).toEqual(['shinR', 'footR']);
  });

  test('stay where they are the edge of the body', () => {
    const scene: Scene = { ...SCENE, parts: SCENE.parts.map((part) => ({ ...part, pieces: [] })) };
    expect(linesLeft([upright('thighR', 0), upright('shinR', 7)], scene)).toEqual(['thighR', 'shinR']);
  });

  test('give way only as far as the other runs, and go on a little under its end', () => {
    const [thigh] = withoutCrowds([upright('thighR', 0, 200), upright('shinR', 7)], SCENE);
    const [from, to] = [thigh?.strands[0]?.points[0], thigh?.strands[0]?.points.at(-1)] as [Vec2, Vec2];
    expect(thigh?.strands).toHaveLength(1);
    expect(from[1]).toBeGreaterThan(80);
    expect(from[1]).toBeLessThan(115);
    expect(to).toEqual([0, 200]);
  });
});

test('the lines of two legs side by side all stay', () => {
  expect(linesLeft([upright('thighL', 0), upright('shinR', 7)])).toEqual(['thighL', 'shinR']);
});
