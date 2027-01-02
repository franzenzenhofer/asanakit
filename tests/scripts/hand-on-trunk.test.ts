import { describe, expect, test } from 'vitest';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import { type PoseSpec, solvePose } from '@franzenzenhofer/asanakit-engine';
import { gapToTrunk, ON_TRUNK } from '../../scripts/hand-on-trunk.js';

const shoulderstand = (): PoseSpec => {
  const pose = bundledLibrary().poses.get('salamba-sarvangasana');
  if (pose === undefined) throw new Error('Shoulderstand is missing');
  return pose;
};

const withForearmR = (flex: number): PoseSpec => {
  const pose = shoulderstand();
  const { forearmR } = pose.figure.joints;
  if (typeof forearmR !== 'object') throw new Error('the right elbow of Shoulderstand has no angles');
  return { ...pose, figure: { ...pose.figure, joints: { ...pose.figure.joints, forearmR: { ...forearmR, flex } } } };
};

describe('a hand that carries the back', () => {
  test('lies on it in Shoulderstand, on both sides alike', () => {
    const skeleton = solvePose(shoulderstand());
    expect(gapToTrunk(skeleton, 'handL')).toBeLessThan(ON_TRUNK);
    expect(gapToTrunk(skeleton, 'handR')).toBeCloseTo(gapToTrunk(skeleton, 'handL'), 3);
  });

  test('is found in the air when its elbow opens by 12 degrees, though its tip is still within 0.12 of the waist', () => {
    const skeleton = solvePose(withForearmR(110));
    const { handTipR, waist } = skeleton.landmarks;
    expect(Math.hypot(handTipR[0] - waist[0], handTipR[1] - waist[1], handTipR[2] - waist[2])).toBeLessThan(0.12);
    expect(gapToTrunk(skeleton, 'handR')).toBeGreaterThan(0.045);
    expect(gapToTrunk(skeleton, 'handL')).toBeLessThan(ON_TRUNK);
  });
});
