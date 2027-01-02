/**
 * Arms and legs with a shape, for the style that fills them. Every segment is a round body that gets thinner from
 * joint to joint, with the radii of the body table (`core/body.ts`), seen by the camera.
 *
 * Two segments share the ball at their joint, so filled in one colour they are one limb. It ends in a hand or a foot, which
 * has a shape of its own (`hands-feet.ts`). The outline of a body is another matter: see `outlined.ts`.
 */
import { type EndRadii, LIMB_RADII } from '../../core/body.js';
import type { BoneId } from '../../core/types.js';
import { add, scale, type Vec2 } from '../../core/vec2.js';
import type { ViewBone } from '../camera.js';
import type { RenderContext } from '../context.js';
import { CLOSE, polyline } from '../path.js';
import { el, group, type SvgNode } from '../svg.js';
import { holds, outlineOf } from './convex.js';
import { archBeside, SEAM } from './filled-crotch.js';
import { handOrFootPath, isHandOrFoot } from './hands-feet.js';
import { hullOutlines } from './hull.js';
import { musclePatches } from './muscle-regions.js';
import { type Taper, taperPath } from './taper.js';
import { trunkBody } from './trunk.js';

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

/** The other thigh of a thigh. */
const OTHER: Readonly<Partial<Record<BoneId, BoneId>>> = { thighL: 'thighR', thighR: 'thighL' };

const middleOf = (corners: readonly Vec2[]): Vec2 => scale(corners.reduce(add, [0, 0]), 1 / corners.length);

/** What a thigh has besides its taper: its side of the arch between the two, as convex pieces. Over a trunk of the other tone there is none. */
export const archOf = (id: BoneId, ctx: RenderContext): Vec2[][] => {
  const other = OTHER[id];
  const [own, its] = [limbTaper(id, ctx), other === undefined ? null : limbTaper(other, ctx)];
  const [unit, { stroke, strokeLeft }] = [ctx.proj.s * ctx.skeleton.scale, ctx.style.figure];
  const isOneTone = id !== 'thighL' || stroke === strokeLeft;
  const arch = own === null || its === null ? [] : archBeside(own, its, { unit, seam: unit * SEAM[isOneTone ? 'sameTone' : 'otherTone'] });
  // In the tone of the trunk it may lie over it.
  if (arch.length === 0 || isOneTone) return arch;
  const trunk = trunkBody(ctx).cover.map((ovals) => outlineOf(hullOutlines(ovals, [0])[0] as Vec2[]));
  // The last two pieces lie in the edges of the thigh and of the trunk.
  const isInTrunk = arch.slice(0, -2).map(middleOf).some((place) => trunk.some((piece) => holds(piece, place)));
  return isInTrunk ? [] : arch;
};

export const reversed = ({ from, to }: Taper): Taper => ({ from: to, to: from });

const filled = (bone: ViewBone, d: string, tone: string): SvgNode =>
  el('path', { 'data-bone': bone.id, 'data-side': bone.side, d, fill: tone });

/** Its name tells of which limb it is the beginning: a body may have several. */
const capShape = (limb: BoneId, d: string | undefined, { style }: RenderContext): SvgNode[] =>
  (d === undefined || d === '' ? [] : [el('path', { 'data-part': `${limb}Cap`, d, fill: style.figure.stroke })]);

/**
 * A filled segment of an arm or a leg, or null for a bone that is none. One that is interrupted has the path `withGaps`
 * instead of its own. The ball in which it is joined to the trunk has the tone of the trunk: `cap`.
 */
export const limbShape = (bone: ViewBone, tone: string, ctx: RenderContext, { withGaps, cap }: { readonly withGaps?: string | undefined; readonly cap?: string | undefined } = {}): SvgNode | null => {
  if (isHandOrFoot(bone.id)) return filled(bone, withGaps ?? handOrFootPath(bone.id, ctx), tone);
  const taper = limbTaper(bone.id, ctx);
  if (taper === null) return null;
  const whole = (): string => taperPath(taper) + archOf(bone.id, ctx).map((corners) => polyline(corners) + CLOSE).join('');
  return group({}, [filled(bone, withGaps ?? whole(), tone), ...capShape(bone.id, cap, ctx), ...musclePatches(bone.id, ctx)]);
};
