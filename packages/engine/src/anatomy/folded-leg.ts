/**
 * A folded leg that is turned out: Lotus, Half Lotus, Fire Log.
 *
 * The knee of the rig bends about one axis and gives nothing to the side, so which way the shin of a folded leg points is all put
 * down to the hip. In a body the hip has help: https://www.yoganatomy.com/lotus-pose-anatomically-possible/ describes hip, knee and
 * ankle as one chain, and a pelvis that tips back asks for less. How they share the turn nobody has measured. That together they
 * make up what a hip lacks is our inference, from the plain fact that trained people do sit in Lotus. So such a figure is not a
 * body that cannot exist, which is an error, but one that few people have, and that is a warning.
 *
 * It holds for every figure and asks for no name of a pose: only for a knee that is folded.
 */
import type { Skeleton } from '../core/types.js';
import { bendOf } from './expect.js';
import { issueOf } from './issue-message.js';
import type { Issue } from './issue.js';
import { ANGLE_EPSILON } from './rom-check.js';
import { MOST_TURNED_OUT } from './rom.js';

/** Folded is a knee bent at least this far: then the shin lies across and the foot has a place on or under the other leg. */
const FOLDED = 90;

const KNEES = { thighL: 'kneeL', thighR: 'kneeR' } as const;

/** The finding at a hip said of the whole leg, where it is the leg that turns out and not the hip alone. Any other one as it is. */
export const saidOfFoldedLeg = (skeleton: Skeleton) => (issue: Issue): Issue => {
  if (issue.code !== 'joint-range' || issue.channel !== 'twist') return issue;
  const { bone, side, channel, measured, limit, beyond } = issue;
  if ((bone !== 'thighL' && bone !== 'thighR') || measured < 0 || measured > MOST_TURNED_OUT + ANGLE_EPSILON) return issue;
  if (bendOf(skeleton, KNEES[bone]) < FOLDED - ANGLE_EPSILON) return issue;
  return issueOf({ code: 'leg-turned-out', severity: 'warning', bone, side, channel, measured, limit, beyond });
};
