import { mirrorPose } from './mirror.js';
import type { PoseSpec, StepSpec } from './schema.js';
import type { BodySide, Breath, StepSide } from './vocabulary.js';

/** A step flattened to one concrete rendering: one pose, one side. */
export interface ExpandedStep {
  readonly pose: PoseSpec;
  readonly label: string;
  readonly section: string;
  readonly breath?: Breath;
  readonly count: number;
  readonly side: Exclude<StepSide, 'both'>;
  readonly note?: string;
}

/** What a step takes from the document around it. */
export interface StepContext {
  readonly section: string;
  /** The side that comes first when a step has both. */
  readonly startSide: BodySide;
}

const sidesOf = (side: StepSide, startSide: BodySide): readonly ExpandedStep['side'][] => {
  if (side !== 'both') return [side];
  return startSide === 'left' ? ['left', 'right'] : ['right', 'left'];
};

/**
 * Expand one step into the poses it actually renders: `side: both` becomes one after the other, which is how the
 * practice runs. The pose is drawn as authored on the side it shows, and mirrored on the other one. The single source
 * of truth for side expansion; sequences and sheets share it.
 */
export const expandStep = (step: StepSpec, pose: PoseSpec, { section, startSide }: StepContext): ExpandedStep[] =>
  sidesOf(step.side, startSide).map((side) => ({
    pose: side === 'none' || side === pose.shows ? pose : mirrorPose(pose),
    label: step.label ?? pose.name,
    section,
    ...(step.breath === undefined ? {} : { breath: step.breath }),
    count: step.count,
    side,
    ...(step.note === undefined ? {} : { note: step.note }),
  }));
