import { lowestPoint, lowestPointOf } from '../core/floor.js';
import { LANDMARK_IDS, sideOf, type LandmarkId, type Skeleton } from '../core/types.js';
import { TOUCHES_FLOOR } from '../format/relations.js';
import { issueOf } from './issue-message.js';
import type { Issue } from './issue.js';


const lowestLandmark = ({ landmarks }: Skeleton): LandmarkId =>
  LANDMARK_IDS.reduce((lowest, id) => (landmarks[id][1] < landmarks[lowest][1] ? id : lowest));

/**
 * A figure floats when there is air under its body. It sinks when a joint is under the floor: a body may reach below its joints, and a
 * picture raises it by that.
 */
export const groundIssues = (skeleton: Skeleton): Issue[] => {
  const [sunk, floating] = [-skeleton.bounds.minY, lowestPoint(skeleton)];
  const gap = Math.max(sunk, floating);
  if (gap <= TOUCHES_FLOOR * skeleton.scale) return [];
  const landmark = lowestLandmark(skeleton);
  return [issueOf({ code: sunk > floating ? 'below-ground' : 'no-ground-contact', severity: 'error', landmark, side: sideOf(landmark), gap })];
};

/** Those of these landmarks that are on the floor under the lowest place of the body. */
export const touchingOf = (skeleton: Skeleton, landmarks: readonly LandmarkId[]): readonly LandmarkId[] => {
  if (landmarks.length === 0) return [];
  const floor = lowestPoint(skeleton);
  return landmarks.filter((landmark) => lowestPointOf(skeleton, landmark) - floor <= TOUCHES_FLOOR * skeleton.scale);
};

/**
 * The declared contact points are the pose's own claim about which parts of the
 * body are on the floor. Checking them is what catches a limb that was meant to
 * reach the mat and does not - the single most common authoring mistake.
 * They are measured from the lowest place of the body, so that a figure that floats is told so once.
 */
export const contactIssues = (skeleton: Skeleton, contact: readonly LandmarkId[]): Issue[] => {
  const touching = touchingOf(skeleton, contact);
  return contact.filter((landmark) => !touching.includes(landmark)).map((landmark) =>
    issueOf({
      code: 'contact-off-ground', severity: 'error', landmark, side: sideOf(landmark), gap: lowestPointOf(skeleton, landmark) - lowestPoint(skeleton),
    }));
};
