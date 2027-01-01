/** How deep the large parts of a figure lie in the picture, for everything that has to know what is in front. */
import { HEAD_RADII } from '../core/body.js';
import type { BoneId } from '../core/types.js';
import { snapView, type ViewSkeleton } from './camera.js';
import type { RenderContext } from './context.js';
import { JUST_IN_FRONT } from './paint-order.js';

export const TRUNK_BONES: readonly BoneId[] = ['pelvis', 'spine', 'thorax', 'neck', 'clavicleL', 'clavicleR', 'hipL', 'hipR'];

export const trunkDepth = (skeleton: ViewSkeleton): number => {
  const depths = TRUNK_BONES.map((id) => skeleton.bones[id].depth);
  return snapView(depths.reduce((sum, d) => sum + d, 0) / depths.length);
};

/**
 * Where the head goes down. Beside a trunk with a shape, an upright head is about as deep as the trunk, and the neck, which
 * is part of the trunk, would run over the chin. The head is deeper than the neck, so it lies over the neck unless it is
 * behind the trunk by more than half its own depth.
 */
export const headDepth = ({ skeleton, style }: RenderContext): number => {
  const { depth } = skeleton.bones.head;
  const trunk = trunkDepth(skeleton);
  const isBehind = trunk - depth > HEAD_RADII.front * skeleton.scale;
  return style.figure.body === 'line' || isBehind ? depth : Math.max(depth, trunk + JUST_IN_FRONT);
};

export const HEAD_KEY = 'head';
