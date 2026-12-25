import { LANDMARK_IDS, sideOf, type LandmarkId, type Skeleton } from '../core/types.js';
import { issueOf } from './issue-message.js';
import type { Issue } from './issue.js';

const GROUND_TOLERANCE = 0.02;
/** In statures, so it grows with the scale of the figure. */
const CONTACT_TOLERANCE = 0.035;

const lowestLandmark = ({ landmarks }: Skeleton): LandmarkId =>
  LANDMARK_IDS.reduce((lowest, id) => (landmarks[id][1] < landmarks[lowest][1] ? id : lowest));

export const groundIssues = (skeleton: Skeleton): Issue[] => {
  const height = skeleton.bounds.minY;
  if (Math.abs(height) <= GROUND_TOLERANCE) return [];
  const landmark = lowestLandmark(skeleton);
  const code = height < 0 ? 'below-ground' : 'no-ground-contact';
  return [issueOf({ code, severity: 'error', landmark, side: sideOf(landmark), gap: Math.abs(height) })];
};

/**
 * The declared contact points are the pose's own claim about which parts of the
 * body are on the floor. Checking them is what catches a limb that was meant to
 * reach the mat and does not - the single most common authoring mistake.
 */
export const contactIssues = (skeleton: Skeleton, contact: readonly LandmarkId[]): Issue[] =>
  contact.flatMap((landmark) => {
    const gap = skeleton.landmarks[landmark][1] - skeleton.bounds.minY;
    if (gap <= CONTACT_TOLERANCE * skeleton.scale) return [];
    return [issueOf({ code: 'contact-off-ground', severity: 'error', landmark, side: sideOf(landmark), gap })];
  });
