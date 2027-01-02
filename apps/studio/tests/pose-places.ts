/** Where the parts of an asana are in the room, for tests that compare what a teacher did with what the body does. */
import {
  completePose, jointAngle, LANDMARK_IDS, solvePose, validatePose, type LandmarkId, type PoseSpecInput, type Vec3,
} from '@franzenzenhofer/asanakit-engine';

export const placeOf = (pose: PoseSpecInput, landmark: LandmarkId): Vec3 => solvePose(completePose(pose)).landmarks[landmark];

/** How far a point of the body is from where it is in the other asana, in body heights. */
export const apart = (one: PoseSpecInput, other: PoseSpecInput, landmark: LandmarkId): number =>
  Math.hypot(...placeOf(one, landmark).map((value, i) => value - (placeOf(other, landmark)[i] ?? 0)));

/** The points of the body that are farther than this from where the other asana has them, in body heights. */
export const movedBy = (one: PoseSpecInput, other: PoseSpecInput, within: number): LandmarkId[] =>
  LANDMARK_IDS.filter((landmark) => apart(one, other, landmark) > within);

/** What lint finds in the asana, and what it says of itself counts too. */
export const bodyFaults = (pose: PoseSpecInput): string[] => validatePose(completePose(pose)).map(({ code }) => code);

/** How far an elbow or a knee is bent, in whole degrees. */
export const bendOf = (pose: PoseSpecInput, part: `${'elbow' | 'knee'}${'L' | 'R'}`): number => {
  const bone = part.replace('elbow', 'forearm').replace('knee', 'shin') as `${'forearm' | 'shin'}${'L' | 'R'}`;
  return jointAngle(pose, bone, 'flex').value;
};
