import { type PoseSpec, setInPicture, type Skeleton, solvePose, type StyleId, STYLES } from '@franzenzenhofer/asanakit-engine';

/** The skeleton where a picture in this style has it. With this skeleton the bare lines of any style are in the same place. */
export const drawnSkeleton = (pose: PoseSpec, style: StyleId, hand = STYLES[style].hand): Skeleton =>
  setInPicture(solvePose(pose), { ...STYLES[style], hand });
