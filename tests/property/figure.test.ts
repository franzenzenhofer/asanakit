import { LANDMARK_IDS, mirrorPose, solvePose, type LandmarkId, type PoseSpec, type Vec3 } from '@franzenzenhofer/asanakit-engine';
import { expect } from 'vitest';
import { wholePoses } from './documents.js';
import { law } from './law.js';

/**
 * How far two points may lie apart that are one by the maths, as a share of the largest number that went into them. A
 * double holds 16 digits, and on the way to a toe a handful of turns each cost a part of the last one.
 */
const LAST_DIGITS = 1e-12;

/** The size of the figure and its distance from the middle of the room: what the digits have to be shared by. */
const reach = ({ figure: { root } }: PoseSpec): number => root.scale + Math.max(...root.position.map(Math.abs));

/**
 * The format sets no upper limit to `scale` and `position`, but numbers have one. Of a figure nearly as large as the largest
 * number, the places of two bones add up to infinity, and that has no length and no mirror image.
 */
const LARGEST = Number.MAX_VALUE / 100;
const solvable = wholePoses.filter((pose) => reach(pose) <= LARGEST);

const distance = (a: Vec3, b: Vec3): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

law('every bone keeps its length and hangs on the bone it belongs to', solvable, (pose) => {
  const { bones, rig } = solvePose(pose);
  for (const { id, length, parent, attach } of rig.bones) {
    const { start, end } = bones[id];
    expect(Math.abs(distance(start, end) - length * pose.figure.root.scale), id).toBeLessThanOrEqual(LAST_DIGITS * reach(pose));
    if (parent !== null) expect(start, id).toEqual(attach === 'start' ? bones[parent].start : bones[parent].end);
  }
});

law('the lowest point of a grounded figure is on the floor, to the last digit', solvable, (pose) => {
  const { bones, bounds } = solvePose({ ...pose, figure: { ...pose.figure, grounded: true } });
  const heights = Object.values(bones).flatMap(({ start, end }) => [start[1], end[1]]);
  expect(Math.abs(Math.min(...heights))).toBe(0);
  expect(Math.abs(bounds.minY)).toBe(0);
});

const otherSide = (id: LandmarkId): LandmarkId => id.replace(/[LR]$/, (side) => (side === 'L' ? 'R' : 'L')) as LandmarkId;

law('the figure of the mirrored pose is the mirror image', solvable, (pose) => {
  const [here, there] = [solvePose(pose).landmarks, solvePose(mirrorPose(pose)).landmarks];
  for (const id of LANDMARK_IDS) {
    const [x, y, z] = here[id];
    expect(distance([-x, y, z], there[otherSide(id)]), id).toBeLessThanOrEqual(LAST_DIGITS * reach(pose));
  }
});
