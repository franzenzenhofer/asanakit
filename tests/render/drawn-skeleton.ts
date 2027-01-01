import { type PoseSpec, setInPicture, type Skeleton, solvePose, type StyleId, STYLES } from '@franzenzenhofer/asanakit-engine';

/**
 * A pose that says nothing about the floor but where its head is, for a skeleton that is already where a picture has it: the lines are
 * not laid down once more.
 */
export const asItLies = (pose: PoseSpec): PoseSpec =>
  ({ ...pose, contact: pose.contact.filter((part) => part === 'headTop' || part === 'headCenter'), expect: pose.expect.filter(({ onFloor }) => onFloor === 'headTop' || onFloor === 'headCenter') });

/** The skeleton where a picture in this style has it. With this skeleton the bare lines of any style are in the same place. */
export const drawnSkeleton = (pose: PoseSpec, style: StyleId, hand = STYLES[style].hand): Skeleton =>
  setInPicture(solvePose(pose), { ...STYLES[style], hand }, pose);
