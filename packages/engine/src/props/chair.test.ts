import { describe, expect, test } from 'vitest';
import type { Vec3 } from '../core/vec3.js';
import { completePose } from '../format/index.js';
import { solvePose } from '../solve.js';
import { chairShapes } from './chair.js';
import { boxFaces, cylinderEnds, type Primitive } from './primitives.js';
import type { PropOf, PropShapes } from './shapes.js';

const chair = (given: Partial<PropOf<'chair'>> = {}): PropShapes => {
  const pose = completePose({ asanakit: 3, kind: 'pose', id: 't', name: 'T', props: [{ type: 'chair', ...given }] });
  return chairShapes(pose.props[0] as PropOf<'chair'>, solvePose(pose));
};

const pointsOf = (shape: Primitive): readonly Vec3[] => {
  switch (shape.kind) {
    case 'box':
      return boxFaces(shape).flatMap((face) => face.corners);
    case 'cylinder':
      return cylinderEnds(shape).flatMap((end) => end.corners);
    case 'polygon':
    case 'surface':
      return shape.corners;
    case 'polyline':
      return shape.points;
  }
};

/** The least and the greatest value on each axis. */
const extents = (shapes: readonly Primitive[]): number[][] =>
  [0, 1, 2].map((axis) => {
    const values = shapes.flatMap(pointsOf).map((point) => point[axis] ?? NaN);
    return [Math.min(...values), Math.max(...values)];
  });

const near = (rows: number[][]): unknown[][] => rows.map((row) => row.map((value): unknown => expect.closeTo(value, 6)));

describe('a chair', () => {
  test('stands on the floor and fills the measures of a real one', () => {
    expect(extents(chair().solid)).toEqual(near([[-0.14, 0.14], [0, 0.46], [-0.14, 0.14]]));
  });

  test('has its seat where a figure sits down on it', () => {
    const { drawn, solid } = chair({ seatHeight: 0.3 });
    expect(extents(solid.filter(({ kind }) => kind === 'box'))[1]?.[1]).toBeCloseTo(0.3, 9);
    const level = drawn.filter((shape) => pointsOf(shape).every(([, y]) => Math.abs(y - 0.3) < 1e-9));
    expect(level).toHaveLength(4);
    expect(extents(level)).toEqual(near([[-0.1325, 0.1325], [0.3, 0.3], [-0.1325, 0.1325]]));
  });

  test('has its back behind the figure, which sits looking to +z', () => {
    const above = chair().drawn.flatMap(pointsOf).filter(([, y]) => y > 0.26);
    expect(above.length).toBeGreaterThan(0);
    for (const [, , z] of above) expect(z).toBeLessThan(-0.12);
  });

  test('stands where it is put, turned, and on what is under it', () => {
    const put = chair({ at: [1, 2], y: 0.1, yaw: 90, width: 0.4, depth: 0.2, seatHeight: 0.2, backHeight: 0.3 });
    expect(extents(put.solid)).toEqual(near([[0.9, 1.1], [0.1, 0.6], [1.8, 2.2]]));
  });

  test('never reaches below the floor, however low its seat is', () => {
    expect(extents(chair({ seatHeight: 0.0001 }).solid)[1]?.[0]).toBeCloseTo(0, 9);
  });

  test.each([
    { width: 0.01 }, { depth: 0.01 }, { backHeight: 0.0015 }, { width: 0.0001, depth: 0.0001, seatHeight: 0.0001, backHeight: 0.0001 },
  ])('keeps to its measures, however small they are: %o', (small) => {
    const { width = 0.28, depth = 0.28, seatHeight = 0.25, backHeight = 0.21 } = small as Partial<PropOf<'chair'>>;
    const { solid } = chair(small);
    expect(extents(solid)).toEqual(near([[-width / 2, width / 2], [0, seatHeight + backHeight], [-depth / 2, depth / 2]]));
    const backs = solid.flatMap((shape) => (shape.kind === 'cylinder' && shape.to[1] > seatHeight && shape.from[1] < seatHeight ? [shape] : []));
    expect(backs).toHaveLength(2);
  });

  test('is drawn as lines through the middle of its tubes, so the picture and the model are one chair', () => {
    const { drawn, solid } = chair();
    const lines = drawn.flatMap((shape) => (shape.kind === 'polyline' ? [shape] : []));
    const tubes = solid.flatMap((shape) => (shape.kind === 'cylinder' ? [shape] : []));
    // After the four edges of the seat.
    expect(lines).toHaveLength(4 + tubes.length);
    lines.slice(4).forEach(({ points: [start, end] }, i) => {
      for (const axis of [0, 2] as const) {
        expect(start?.[axis]).toBeCloseTo(tubes[i]?.from[axis] ?? NaN, 9);
        expect(end?.[axis]).toBeCloseTo(tubes[i]?.to[axis] ?? NaN, 9);
      }
    });
  });
});
