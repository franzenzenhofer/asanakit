/** The props that a yoga studio has, and what a tap on one makes of the asana. */
import { addProp, completePose, removeProp, type BodyProp, type PoseSpec, type PoseSpecInput } from '@franzenzenhofer/asanakit-engine';

export type { BodyProp };

/** In the order in which they are offered. */
const PROPS: readonly BodyProp[] = ['block', 'strap', 'wall', 'chair', 'bolster', 'blanket'];

export interface ReadyProp {
  readonly type: BodyProp;
  readonly isThere: boolean;
  /** The asana with this prop, as it is or as it would be. Without it when the asana has no use for the prop. */
  readonly pose: PoseSpec | undefined;
  /** The asana after a tap: without the prop when it is there, else with it. */
  readonly next: PoseSpecInput | undefined;
}

const readyProp = (pose: PoseSpecInput, whole: PoseSpec, type: BodyProp): ReadyProp => {
  if (whole.props.some((prop) => prop.type === type)) return { type, isThere: true, pose: whole, next: removeProp(pose, type) };
  const next = addProp(pose, type) ?? undefined;
  return { type, isThere: false, pose: next === undefined ? undefined : completePose(next), next };
};

export const readyProps = (pose: PoseSpecInput): readonly ReadyProp[] => {
  const whole = completePose(pose);
  return PROPS.map((type) => readyProp(pose, whole, type));
};
