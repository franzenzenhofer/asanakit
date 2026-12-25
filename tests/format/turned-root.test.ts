import { describe, expect, it } from 'vitest';
import { isSymmetric, LANDMARK_IDS, parsePose, solvePose, type PoseSpec, type Vec3 } from '@franzenzenhofer/asanakit-engine';
import { bundledLibrary } from '@franzenzenhofer/asanakit';

const { poses } = bundledLibrary();
const all = [...poses.values()];

const named = (id: string): PoseSpec => {
  const pose = poses.get(id);
  if (pose === undefined) throw new Error(`No bundled pose "${id}"`);
  return pose;
};

/** The pose with this much more yaw, in the middle of the room. */
const turned = (pose: PoseSpec, degrees: number): PoseSpec => ({
  ...pose,
  figure: { ...pose.figure, root: { ...pose.figure.root, position: [0, 0, 0], yaw: pose.figure.root.yaw + degrees } },
});

/** How far the worst landmark is from where a quarter turn to the figure's left takes it. */
const offQuarterTurn = (pose: PoseSpec): number => {
  const [before, after] = [solvePose(turned(pose, 0)).landmarks, solvePose(turned(pose, 90)).landmarks];
  return Math.max(...LANDMARK_IDS.map((id) => {
    const [[x, y, z], [newX, newY, newZ]]: readonly [Vec3, Vec3] = [before[id], after[id]];
    return Math.hypot(newX - z, newY - y, newZ + x);
  }));
};

describe('yaw turns the whole asana in the room', () => {
  it('every landmark of tadasana by 90 degrees about the vertical', () => {
    expect(offQuarterTurn(named('tadasana'))).toBeLessThan(1e-12);
  });

  it('every landmark of every bundled pose', () => {
    expect(all.filter((pose) => offQuarterTurn(pose) > 1e-12).map(({ id }) => id)).toEqual([]);
  });

  it.each([90, -37, 180])('and does not change whether a pose has a side (%d degrees)', (degrees) => {
    expect(all.filter((pose) => isSymmetric(turned(pose, degrees)) !== (pose.shows === undefined)).map(({ id }) => id)).toEqual([]);
  });
});

it('a pose with the key "world" is refused', () => {
  const text = 'asanakit: 3\nkind: pose\nid: x\nname: X\nfigure:\n  world:\n    head: { elevation: 90 }\n';
  expect(() => parsePose(text)).toThrow('figure.world (line 6): the format has no such key');
});
