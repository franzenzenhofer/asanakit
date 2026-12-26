import { type PoseSpec, setOnFloor, type Skeleton, solvePose, type StyleId, STYLES } from '@franzenzenhofer/asanakit-engine';

/**
 * The skeleton where a picture in this style has it. A style with a body raises the figure until it lies on the floor, a
 * style with lines leaves it where the solver put it. With this skeleton the bare lines of any style are in the same place.
 */
export const drawnSkeleton = (pose: PoseSpec, style: StyleId): Skeleton => {
  const solved = solvePose(pose);
  return STYLES[style].figure.body === 'line' ? solved : setOnFloor(solved, STYLES[style]);
};
