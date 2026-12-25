import type { LandmarkId, Skeleton } from '../core/types.js';
import type { Issue } from './issue.js';

const GROUND_TOLERANCE = 0.02;
const CONTACT_TOLERANCE = 0.035;

export const groundIssues = (skeleton: Skeleton): Issue[] => {
  const lowest = skeleton.bounds.minY;
  if (lowest < -GROUND_TOLERANCE) {
    return [
      {
        code: 'below-ground',
        severity: 'error',
        message: `The figure sinks ${Math.abs(lowest).toFixed(2)} below the ground plane. Raise it, or set "grounded: true".`,
      },
    ];
  }
  if (lowest > GROUND_TOLERANCE) {
    return [
      {
        code: 'no-ground-contact',
        severity: 'error',
        message: `The figure floats ${lowest.toFixed(2)} above the ground plane and touches nothing.`,
      },
    ];
  }
  return [];
};

/**
 * The declared contact points are the pose's own claim about which parts of the
 * body are on the floor. Checking them is what catches a limb that was meant to
 * reach the mat and does not - the single most common authoring mistake.
 */
export const contactIssues = (skeleton: Skeleton, contact: readonly LandmarkId[]): Issue[] =>
  contact.flatMap((id): Issue[] => {
    const gap = skeleton.landmarks[id][1] - skeleton.bounds.minY;
    if (gap <= CONTACT_TOLERANCE) return [];
    return [
      {
        code: 'contact-off-ground',
        severity: 'error',
        message: `"${id}" is declared as a contact point but sits ${gap.toFixed(2)} above the ground.`,
      },
    ];
  });
