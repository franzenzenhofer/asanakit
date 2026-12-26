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

/** One figure of a step: its side, and the camera when the step has its own. */
export interface DrawnStep {
  readonly side: ExpandedStep['side'];
  readonly camera?: PoseSpec['camera'] | undefined;
}

const sidesOf = (side: StepSide, startSide: BodySide): readonly ExpandedStep['side'][] => {
  if (side !== 'both') return [side];
  return startSide === 'left' ? ['left', 'right'] : ['right', 'left'];
};

/** How many figures a step is drawn as. */
export const figuresOf = ({ side }: Pick<StepSpec, 'side'>): number => sidesOf(side, DEFAULT_START_SIDE).length;

/**
 * The pose as a step draws it: as authored on the side it shows, and mirrored on the other one. The camera of a step takes
 * the place of the one of the pose before that, so it is mirrored too and both sides show the same of the asana.
 */
export const poseOfStep = (pose: PoseSpec, { side, camera }: DrawnStep): PoseSpec => {
  const seen = camera === undefined ? pose : { ...pose, camera };
  return side === 'none' || side === pose.shows ? seen : mirrorPose(seen);
};

/**
 * Expand one step into the poses it actually renders: `side: both` becomes one after the other, which is how the
 * practice runs. The single source of truth for side expansion.
 */
export const expandStep = (step: StepSpec, pose: PoseSpec, { section, startSide }: StepContext): ExpandedStep[] =>
  sidesOf(step.side, startSide).map((side) => ({
    pose: poseOfStep(pose, { side, camera: step.camera }),
    label: step.label ?? pose.name,
    section,
    ...(step.breath === undefined ? {} : { breath: step.breath }),
    ...(step.seconds === undefined ? { count: step.count ?? 1 } : { seconds: step.seconds }),
    side,
    ...(step.note === undefined ? {} : { note: step.note }),
  }));
