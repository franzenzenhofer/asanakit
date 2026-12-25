import { mirrorPose } from './mirror.js';
import type { PoseSpec } from './schema.js';
import type { StepSpec } from './sheet.js';
import { type BodySide, type Breath, DEFAULT_START_SIDE, type StepSide } from './vocabulary.js';

/** A step flattened to one concrete rendering: one pose, one side. */
export interface ExpandedStep {
  readonly pose: PoseSpec;
  readonly label: string;
  readonly section: string;
  readonly breath?: Breath;
  /** Breaths held, or else the time in seconds. */
  readonly count?: number;
  readonly seconds?: number;
  readonly side: Exclude<StepSide, 'both'>;
  readonly note?: string;
}

/** What a step takes from the sheet around it. */
export interface StepContext {
  readonly section: string;
  /** The side that comes first when a step has both. */
  readonly startSide: BodySide;
}

const sidesOf = (side: StepSide, startSide: BodySide): readonly ExpandedStep['side'][] => {
  if (side !== 'both') return [side];
  return startSide === 'left' ? ['left', 'right'] : ['right', 'left'];
};

/** How many figures a step is drawn as. */
export const figuresOf = ({ side }: Pick<StepSpec, 'side'>): number => sidesOf(side, DEFAULT_START_SIDE).length;

/** The camera of a step is used as it is, also for a mirrored figure. */
const seenFrom = (camera: StepSpec['camera'], pose: PoseSpec): PoseSpec => (camera === undefined ? pose : { ...pose, camera });

/**
 * Expand one step into the poses it actually renders: `side: both` becomes one after the other, which is how the
 * practice runs. The pose is drawn as authored on the side it shows, and mirrored on the other one. The single source
 * of truth for side expansion.
 */
export const expandStep = (step: StepSpec, pose: PoseSpec, { section, startSide }: StepContext): ExpandedStep[] =>
  sidesOf(step.side, startSide).map((side) => ({
    pose: seenFrom(step.camera, side === 'none' || side === pose.shows ? pose : mirrorPose(pose)),
    label: step.label ?? pose.name,
    section,
    ...(step.breath === undefined ? {} : { breath: step.breath }),
    ...(step.seconds === undefined ? { count: step.count ?? 1 } : { seconds: step.seconds }),
    side,
    ...(step.note === undefined ? {} : { note: step.note }),
  }));
