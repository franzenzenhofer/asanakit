/** What one asana lends to another. */
import { borrowRegion, type BodyRegion, type PoseSpecInput } from '@franzenzenhofer/asanakit-engine';
import { withFooting, withSideOf, type PartId } from './drag.js';

export type { BodyRegion };

const HANDS: readonly PartId[] = ['elbowL', 'handL', 'elbowR', 'handR'];

/** The parts that can leave the floor or come down on it with a region. */
const MOVED: Readonly<Record<BodyRegion, readonly PartId[]>> = {
  arms: HANDS, legs: ['kneeL', 'footL', 'kneeR', 'footR'], 'upper-body': ['head', ...HANDS], head: ['head'],
};

/** The asana with this region of the lender. What does not reach the floor there is not held there any more. */
export const borrowed = (asana: PoseSpecInput, lender: PoseSpecInput, region: BodyRegion): PoseSpecInput =>
  withSideOf(withFooting(borrowRegion(asana, lender, region), asana, MOVED[region]), lender.shows ?? 'left');
