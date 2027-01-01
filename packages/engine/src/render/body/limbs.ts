/**
 * Arms and legs with a shape, for the style that fills them. Every segment is a round body that gets thinner from
 * joint to joint, with the radii of the body table (`core/body.ts`), seen by the camera.
 *
 * Two segments share the ball at their joint, so filled in one colour they are one limb. It ends in a hand or a foot, which
 * has a shape of its own (`hands-feet.ts`). The outline of a body is another matter: see `outlined.ts`.
 */
import { type EndRadii, LIMB_RADII } from '../../core/body.js';
import type { BoneId } from '../../core/types.js';
import type { ViewBone } from '../camera.js';
import type { RenderContext } from '../context.js';
import { el, group, type SvgNode } from '../svg.js';
import { handOrFootPath, isHandOrFoot } from './hands-feet.js';
import { musclePatches } from './muscle-regions.js';
import { type Taper, taperPath } from './taper.js';

const taperOf = (bone: ViewBone, radii: EndRadii, { proj, skeleton }: RenderContext): Taper => {
  const size = proj.s * skeleton.scale;
  return {
    from: { centre: proj.p(bone.start), radius: radii.start * size },
    to: { centre: proj.p(bone.end), radius: radii.end * size },
  };
};

/** A segment of an arm or a leg in the picture, or null for a bone that is none. */
export const limbTaper = (id: BoneId, ctx: RenderContext): Taper | null => {
  const radii = LIMB_RADII[id];
  return radii === undefined ? null : taperOf(ctx.skeleton.bones[id], radii, ctx);
};

export const reversed = ({ from, to }: Taper): Taper => ({ from: to, to: from });

const filled = (bone: ViewBone, d: string, tone: string): SvgNode =>
  el('path', { 'data-bone': bone.id, 'data-side': bone.side, d, fill: tone });

/**
 * A filled segment of an arm or a leg, or null for a bone that is none. One that is interrupted has the path `withGaps`
 * instead of its own.
 */
export const limbShape = (bone: ViewBone, tone: string, ctx: RenderContext, withGaps?: string): SvgNode | null => {
  if (isHandOrFoot(bone.id)) return filled(bone, withGaps ?? handOrFootPath(bone.id, ctx), tone);
  const taper = limbTaper(bone.id, ctx);
  if (taper === null) return null;
  return group({}, [filled(bone, withGaps ?? taperPath(taper), tone), ...musclePatches(bone.id, ctx)]);
};
