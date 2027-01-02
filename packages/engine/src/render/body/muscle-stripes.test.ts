import { describe, expect, test } from 'vitest';
import type { Vec2 } from '../../core/vec2.js';
import { completePose } from '../../format/index.js';
import { solvePose } from '../../solve.js';
import { areaOf, stripsFor } from './muscle-regions.js';
import { type Drawn, stripesOf } from './muscle-stripes.js';
import { type Sight, sizeOf } from './strip-net.js';

const UNIT = 100;
const pose = completePose({ asanakit: 4, kind: 'pose', id: 'test', name: 'Test', figure: {} });
const [strip] = stripsFor('hamstrings', solvePose(pose));
if (strip === undefined) throw new Error('The hamstrings have no strip.');

/** From behind, where nothing of the body lies over the back of the thigh. */
const sight: Sight = { toCamera: [0, 0, -1], inPicture: ([x, y, z]) => [-x * UNIT, -y * UNIT, -z * UNIT], margin: 0.01, unit: UNIT, scale: 1, band: 0.0135, across: [0, 1], apart: null, isSeen: () => true };
const LOOK = { least: 1.2, breadth: 5, stripe: 0.012, unit: UNIT, gap: 0.4, line: 2 } as const;
const drawnUnder = (over: readonly Vec2[][]): Drawn => stripesOf([{ strip, sight }], LOOK)(over);

const all = drawnUnder([]);
const corners = all.rings.flat();
const edge = (axis: 0 | 1, share: number): number => {
  const places = corners.map((corner) => corner[axis]);
  return Math.min(...places) + share * (Math.max(...places) - Math.min(...places));
};
/** What lies over the muscle, in shares of its width and its height. */
const box = ([left, right]: Vec2, [top, bottom]: Vec2): Vec2[] =>
  [[edge(0, left), edge(1, top)], [edge(0, right), edge(1, top)], [edge(0, right), edge(1, bottom)], [edge(0, left), edge(1, bottom)]];

describe('the stripes of a stretched muscle that is turned away from the camera', () => {
  /** The muscle as it looks when its length is foreshortened to a share. */
  const seenAt = (share: number, least: number = LOOK.least): readonly Vec2[][] =>
    stripesOf([{ strip, sight: { ...sight, inPicture: ([x, y, z]) => [-x * UNIT, -y * UNIT * share, -z * UNIT] } }], { ...LOOK, least })([]).rings;

  test('are fewer and thicker where the usual ones would be hairlines', () => {
    const rings = seenAt(0.4);
    expect(rings.length).toBeGreaterThan(1);
    expect(rings.length).toBeLessThan(all.rings.length);
    for (const ring of rings) expect(sizeOf(ring).width).toBeGreaterThan(0.4 * LOOK.line * 0.9);
  });

  test('stay as they are where they are thin and thicker ones would show much less of the muscle', () => {
    // So short a stripe is a dot if it is thicker, and only the longest ones would be left.
    const rings = seenAt(0.5, 2);
    for (const ring of rings) expect(sizeOf(ring).width).toBeLessThan(0.4 * LOOK.line);
    expect(rings.length).toBe(seenAt(1, 2).length);
  });

  test('are not drawn where thicker ones would be hairlines too', () => {
    expect(seenAt(0.1)).toEqual([]);
  });
});

describe('the stripes of a stretched muscle under another one', () => {
  test('with nothing over them all are there', () => {
    expect(all.rings.length).toBeGreaterThan(5);
  });

  test('a muscle over its lower half leaves the whole stripes of the upper half, and the ground only there', () => {
    const { rings, ground } = drawnUnder([box([-1, 2], [0.5, 2])]);
    expect(rings.length).toBeGreaterThan(1);
    expect(rings.length).toBeLessThan(all.rings.length);
    expect(Math.max(...ground.flat().map(([, y]) => y))).toBeLessThan(edge(1, 0.5));
  });

  test('if only the ends of the stripes stick out beside it, nothing is drawn', () => {
    expect(drawnUnder([box([0.12, 2], [-1, 2])])).toEqual({ rings: [], ground: [] });
  });

  test('if one stripe is left at the end, nothing is drawn', () => {
    expect(drawnUnder([box([-1, 2], [0.14, 2])]).rings).toEqual([]);
  });

  test('single stripes with covered ones between them are no pattern', () => {
    const between = all.rings.filter((_, i) => i % 2 === 1);
    expect(drawnUnder(between).rings).toEqual([]);
  });

  test('a stripe that stays is a fair part of a whole one', () => {
    const least = Math.min(...all.rings.map(areaOf));
    for (const ring of drawnUnder([box([0.5, 2], [-1, 2])]).rings) expect(areaOf(ring)).toBeGreaterThan(0.2 * least);
  });
});
