import type { BoneId } from '../core/types.js';
import type { Channel } from './rom.js';

const LEFT_JOINTS = {
  clavicleL: 'shoulder girdle',
  upperArmL: 'shoulder',
  forearmL: 'elbow',
  handL: 'wrist',
  hipL: 'half of the pelvis',
  thighL: 'hip',
  shinL: 'knee',
  footL: 'ankle',
} as const;

const CENTER_JOINTS = {
  pelvis: 'pelvis',
  spine: 'lower back',
  thorax: 'upper back',
  neck: 'neck',
  head: 'head',
} as const;

/** What a person calls the joint that moves this bone: "left knee" for the left shin. */
export const jointName = (bone: BoneId, channel: Channel): string => {
  if (bone in CENTER_JOINTS) return CENTER_JOINTS[bone as keyof typeof CENTER_JOINTS];
  const side = bone.endsWith('L') ? 'left' : 'right';
  const left = bone.replace(/R$/, 'L') as keyof typeof LEFT_JOINTS;
  // The elbow only bends: turning the palm is a movement of the two forearm bones.
  if (left === 'forearmL' && channel === 'twist') return `${side} forearm`;
  // The ankle moves the toes up and down: turning or tipping is a movement of the foot.
  if (left === 'footL' && channel !== 'flex') return `${side} foot`;
  return `${side} ${LEFT_JOINTS[left]}`;
};
