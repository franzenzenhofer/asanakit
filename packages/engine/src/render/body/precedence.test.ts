/** Which part of a body lies over which, in figures whose answer is plain. */
import { describe, expect, test } from 'vitest';
import type { CameraInput } from '../../core/camera.js';
import { parsePose, type PoseSpec } from '../../format/index.js';
import { sceneOf } from '../scene.js';
import { type BodyPart, bodyParts, type PartId, passageThrough } from './part.js';
import { precedenceIn } from './precedence.js';

const poseWith = (figure: string): PoseSpec => parsePose(`asanakit: 4\nkind: pose\nid: t\nname: T\nfigure:\n${figure}`, 't.pose.yaml');
const STANDING = poseWith('  joints: {}\n');
/** Both thighs forward and both shins back under them. */
const FOLDED = poseWith('  aim:\n    thighL: { azimuth: 0, elevation: 0 }\n    shinL: { azimuth: 180, elevation: -10 }\n');

const lead = (pose: PoseSpec, camera: CameraInput, a: PartId, b: PartId): number => {
  const { ctx } = sceneOf(pose, { camera, style: 'outline' });
  const parts = bodyParts(ctx);
  const named = (id: PartId): BodyPart => parts.find((part) => part.id === id) as BodyPart;
  const precedence = precedenceIn(parts, ctx);
  expect(Math.sign(precedence(named(b), named(a))), 'asked the other way round').toBe(-Math.sign(precedence(named(a), named(b))) + 0);
  return precedence(named(a), named(b));
};

describe('which of two parts is in front', () => {
  test('from one side it is the limb on that side, from the other the other one', () => {
    expect(lead(STANDING, 'left', 'shinL', 'shinR')).toBeGreaterThan(0);
    expect(lead(STANDING, 'right', 'shinL', 'shinR')).toBeLessThan(0);
  });

  test('an arm that hangs beside the trunk is drawn over it from the front and from the back', () => {
    for (const camera of ['front', 'back'] as const) expect(lead(STANDING, camera, 'forearmL', 'torso'), camera).toBeGreaterThanOrEqual(0);
  });

  test('in a folded knee the thigh lies over the shin from above', () => {
    expect(lead(FOLDED, 'top', 'thighL', 'shinL')).toBeGreaterThan(0);
  });

  test('whoever asks with some pieces of a part only is told about the whole part, and so is everybody after that', () => {
    const { ctx } = sceneOf(STANDING, { camera: 'side', style: 'outline' });
    const parts = bodyParts(ctx);
    const [trunk, arm] = ['torso', 'forearmL'].map((id) => parts.find((part) => part.id === id)) as [BodyPart, BodyPart];
    const answer = precedenceIn(parts, ctx)(trunk, arm);
    expect(answer).toBeGreaterThan(0);
    for (const piece of trunk.pieces) {
      const precedence = precedenceIn(parts, ctx);
      expect(precedence({ ...trunk, pieces: [piece] }, arm)).toBe(answer);
      expect(precedence(trunk, arm)).toBe(answer);
    }
  });

  test('two parts that never lie over each other are equal', () => {
    expect(Math.abs(lead(STANDING, 'front', 'handL', 'footR'))).toBe(0);
  });
});

test('the parts of a body are as thick as they are deep: from the front a shin is a tube', () => {
  const { ctx } = sceneOf(STANDING, { camera: 'front', style: 'outline' });
  const shin = bodyParts(ctx).find(({ id }) => id === 'shinL') as BodyPart;
  const { minX, maxX, minY, maxY } = shin.pieces[0]?.box ?? { minX: 0, maxX: 0, minY: 0, maxY: 0 };
  const [near = NaN, far = NaN] = passageThrough(shin, (minX + maxX) / 2, (minY + maxY) / 2) ?? [];
  expect((near - far) / (maxX - minX)).toBeGreaterThan(0.6);
  expect((near - far) / (maxX - minX)).toBeLessThan(1.1);
  expect(passageThrough(shin, minX - 1, minY)).toBeNull();
});
