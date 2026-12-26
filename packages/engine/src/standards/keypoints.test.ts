import { describe, expect, test } from 'vitest';
import { DEFAULT_RIG } from '../core/rig.js';
import { solveSkeleton } from '../core/skeleton.js';
import { COCO_17, KEYPOINT_FORMATS, MEDIAPIPE_33, toKeypoints, type KeypointFormat } from './keypoints.js';
import type { KinematicPose, Skeleton } from '../core/types.js';
import type { Vec3 } from '../core/vec3.js';
import { mirrorPose, parsePose, type PoseSpec } from '../format/index.js';
import { solvePose } from '../solve.js';

const POSE: KinematicPose = {
  root: { position: [0, 0, 0], yaw: 0, pitch: 0, roll: 0, scale: 1 },
  joints: {},
  aim: {},
  grounded: true,
};

const skeleton = solveSkeleton(POSE, DEFAULT_RIG);

describe('keypoint export', () => {
  test('MediaPipe has 33 landmarks and COCO has 17', () => {
    expect(MEDIAPIPE_33).toHaveLength(33);
    expect(COCO_17).toHaveLength(17);
  });

  test('every format on the list is one that can be exported, under its own name', () => {
    expect(KEYPOINT_FORMATS.map((format) => toKeypoints(skeleton, format))).toMatchObject([
      { format: 'mediapipe33', keypoints: { length: 33 } },
      { format: 'coco17', keypoints: { length: 17 } },
    ]);
  });

  test.each(['bogus', 'COCO17', 'toString', ''])('"%s" is no format, also for a program without types', (name) => {
    expect(() => toKeypoints(skeleton, name as KeypointFormat)).toThrow(`"${name}" is no keypoint format. Known: mediapipe33, coco17`);
  });

  test('exports every landmark of the requested standard, in order', () => {
    const kp = toKeypoints(skeleton, 'coco17');
    expect(kp.keypoints).toHaveLength(17);
    expect(kp.keypoints[0]?.name).toBe('nose');
    expect(kp.keypoints.map((k) => k.index)).toEqual([...Array(17).keys()]);
  });

  test('places the shoulders above the hips and the ankles below both', () => {
    const kp = toKeypoints(skeleton, 'mediapipe33');
    const at = (name: string) => kp.keypoints.find((k) => k.name === name);
    expect(at('left_shoulder')?.y).toBeGreaterThan(at('left_hip')?.y as number);
    expect(at('left_hip')?.y).toBeGreaterThan(at('left_ankle')?.y as number);
    expect(at('nose')?.y).toBeGreaterThan(at('left_shoulder')?.y as number);
  });

  test('carries a real z: the nose sits in front of the ears', () => {
    const kp = toKeypoints(skeleton, 'mediapipe33');
    const at = (name: string) => kp.keypoints.find((k) => k.name === name);
    expect(at('nose')?.z).toBeGreaterThan(at('left_ear')?.z as number);
    expect(at('left_foot_index')?.z).toBeGreaterThan(at('left_ankle')?.z as number);
  });

  test('normalised export uses image coordinates: 0..1 with y pointing down', () => {
    const kp = toKeypoints(skeleton, 'mediapipe33', { normalize: true });
    for (const k of kp.keypoints) {
      expect(k.x).toBeGreaterThanOrEqual(0);
      expect(k.x).toBeLessThanOrEqual(1);
      expect(k.y).toBeGreaterThanOrEqual(0);
      expect(k.y).toBeLessThanOrEqual(1);
    }
    const nose = kp.keypoints.find((k) => k.name === 'nose');
    const ankle = kp.keypoints.find((k) => k.name === 'left_ankle');
    expect(nose?.y).toBeLessThan(ankle?.y as number);
  });

  test('reports the skeleton edges so a consumer can draw the pose', () => {
    const kp = toKeypoints(skeleton, 'coco17');
    expect(kp.edges.length).toBeGreaterThan(10);
    for (const [a, b] of kp.edges) {
      expect(a).toBeLessThan(kp.keypoints.length);
      expect(b).toBeLessThan(kp.keypoints.length);
    }
  });
});

const pointsOf = (solved: Skeleton): ReadonlyMap<string, Vec3> =>
  new Map(toKeypoints(solved, 'mediapipe33').keypoints.map(({ name, x, y, z }) => [name, [x, y, z]]));

const OTHER_SIDE: Readonly<Record<string, string>> = { left: 'right', right: 'left' };

const otherSide = (name: string): string => name.replace(/left|right/, (side) => OTHER_SIDE[side] as string);

/** Every point of `image` is the point of the other side of `original`, reflected across the middle plane. */
const expectMirrored = (image: Skeleton, original: Skeleton): void => {
  const points = pointsOf(original);
  for (const [name, [x, y, z]] of pointsOf(image)) {
    const [mx, my, mz] = points.get(otherSide(name)) as Vec3;
    expect(x, `${name} x`).toBeCloseTo(-mx, 9);
    expect(y, `${name} y`).toBeCloseTo(my, 9);
    expect(z, `${name} z`).toBeCloseTo(mz, 9);
  }
};

const poseWith = (figure: string): PoseSpec =>
  parsePose(`asanakit: 3\nkind: pose\nid: sample\nname: Sample\nfigure:\n${figure}`, 'sample.pose.yaml');

const solved = (figure: string): Skeleton => solvePose(poseWith(figure));

describe('left and right keypoints', () => {
  test('with the palms forward the thumb is on the outer side of both hands, the little finger on the inner', () => {
    const points = pointsOf(skeleton);
    const x = (name: string): number => (points.get(name) as Vec3)[0];
    // The left side of the figure is +x.
    expect(x('left_thumb')).toBeGreaterThan(x('left_index'));
    expect(x('left_index')).toBeGreaterThan(x('left_pinky'));
    expect(x('right_thumb')).toBeLessThan(x('right_index'));
    expect(x('right_index')).toBeLessThan(x('right_pinky'));
  });

  test('of a symmetric pose are mirror images', () => {
    expectMirrored(skeleton, skeleton);
  });

  test('of a symmetric pose with twisted forearms are mirror images', () => {
    const arm = { upperArm: '{ flex: 40, abduct: 35 }', forearm: '{ flex: 70, twist: -80 }', hand: '{ abduct: 15 }' };
    const joints = ['L', 'R'].flatMap((side) => Object.entries(arm).map(([bone, value]) => `    ${bone}${side}: ${value}`));
    const twisted = solved(`  joints:\n${joints.join('\n')}\n`);
    expectMirrored(twisted, twisted);
  });

  test('of a mirrored pose are the mirror image of the pose', () => {
    const pose = poseWith([
      '  joints:',
      '    upperArmL: { abduct: 70 }',
      '    forearmL: { flex: 60, twist: 50 }',
      '  aim:',
      '    head: { azimuth: 50, elevation: 60, twist: 20 }',
      '    forearmR: { azimuth: 40, elevation: 20, twist: 25 }',
      '    footR: { azimuth: -30, elevation: 0 }',
      '',
    ].join('\n'));
    expectMirrored(solvePose(mirrorPose(pose)), solvePose(pose));
  });
});

test('the heel lies below the ankle, where the foot meets the floor', () => {
  const points = pointsOf(skeleton);
  expect((points.get('left_heel') as Vec3)[1]).toBeLessThan((points.get('left_ankle') as Vec3)[1]);
  expect((points.get('left_heel') as Vec3)[1]).toBeCloseTo((points.get('left_foot_index') as Vec3)[1], 3);
});
