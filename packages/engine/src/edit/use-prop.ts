/** One tap for a prop: it comes to the place where this asana has a use for it, and it goes again. */
import type { PoseSpecInput } from '../format/index.js';
import type { PropType } from './default-prop.js';
import { withHandsOnBlocks, withoutBlocks } from './hand-block.js';
import { placedProp } from './place-prop.js';

/** What supports the body or leads a hand. A mat and the ground lie under every figure. */
export type BodyProp = Exclude<PropType, 'mat' | 'ground'>;

/**
 * The pose with this prop, or null when it has no use for it. The prop is placed by the figure as it stands now: a wall is behind
 * it, a chair, a bolster and a blanket are under what they bear, and a strap leads a hand to the foot it does not reach. None of
 * them moves the figure, and each is as large as the figure needs it. A block comes under every hand on the floor, and the hand is lifted onto it.
 */
export const addProp = (pose: PoseSpecInput, type: BodyProp): PoseSpecInput | null => {
  if (type === 'block') return withHandsOnBlocks(pose);
  const prop = placedProp(pose, type);
  return prop === null ? null : { ...pose, props: [...(pose.props ?? []), prop] };
};

/**
 * The pose without any prop of this type. A hand that was on a block goes down to the floor again. A pose does not say what it was before,
 * so the claims and contacts that a block made untrue do not come back: whoever takes back a tap keeps the pose of before it.
 */
export const removeProp = (pose: PoseSpecInput, type: BodyProp): PoseSpecInput =>
  (type === 'block' ? withoutBlocks(pose) : { ...pose, props: (pose.props ?? []).filter((prop) => prop.type !== type) });
