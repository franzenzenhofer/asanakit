/**
 * The trunk with a shape, for the styles that have a body: from the hips to the base of the head, with the shoulders and
 * the hip joints. It is one body in space, and the picture is what the camera sees of it. No camera is special.
 *
 * The body is made of convex pieces: what lies between two neighbouring cross sections of the spine, and the girdles,
 * which reach out to the balls of the shoulders and hips where the arms and legs begin. The pieces overlap and are the
 * parts of one path, so filled they are one shape, in the deepest fold too.
 *
 * An outline is that shape a little larger in the colour of the line, and on it the same shape a little smaller in the
 * colour of the paper. What is left is one line round everything, and it can never run through the inside.
 */
import { LIMB_RADII } from '../../core/body.js';
import { QUAT_IDENTITY } from '../../core/quat.js';
import type { BoneId } from '../../core/types.js';
import type { RenderContext } from '../context.js';
import { el, group, type SvgNode } from '../svg.js';
import { ovalOf } from './ellipsoid.js';
import { hullPath, type Oval } from './hull.js';
import { limbOpenings } from './limbs.js';
import { musclePatches } from './muscle-regions.js';
import { spineCurve, STATIONS_PER_BONE } from './spine-curve.js';

/** The ball in which an arm or a leg begins. It is the same from all sides, so its frame does not matter. */
const ballOf = (limb: BoneId, ctx: RenderContext): Oval => {
  const radius = LIMB_RADII[limb]?.start;
  if (radius === undefined) throw new Error(`The body table has no radius for ${limb}`);
  const centre = ctx.skeleton.source.bones[limb].start;
  return ovalOf({ centre, orientation: QUAT_IDENTITY, radii: { side: radius, front: radius, up: radius } }, ctx);
};

/** Where on the curve the girdles hold on to the trunk, counted in bones from the hips. */
const PELVIS_TOP = 0.5;
const ARMPIT = 2.5;
const NECK_ROOT = 3.5;

/** A convex piece of the trunk, as the ovals that one band holds together. */
export interface TrunkPiece {
  readonly ovals: readonly Oval[];
  /** Whether it is a piece of the upper half of the neck, on which the head sits. */
  readonly isNeck: boolean;
}

const curveOf = (ctx: RenderContext): Oval[] =>
  spineCurve(ctx.skeleton.source).map(({ section, ...place }) => ovalOf({ ...place, radii: section }, ctx));

const girdles = (curve: readonly Oval[], ctx: RenderContext): Oval[][] => {
  const at = (bones: number): Oval => curve[bones * STATIONS_PER_BONE] as Oval;
  return [
    [ballOf('thighL', ctx), ballOf('thighR', ctx), at(0), at(PELVIS_TOP)],
    [ballOf('upperArmL', ctx), at(ARMPIT), at(NECK_ROOT)],
    [ballOf('upperArmR', ctx), at(ARMPIT), at(NECK_ROOT)],
  ];
};

const piecesAlong = (curve: readonly Oval[], ctx: RenderContext): TrunkPiece[] => [
  ...curve.slice(1).map((oval, i) => ({ ovals: [curve[i] as Oval, oval], isNeck: i >= NECK_ROOT * STATIONS_PER_BONE })),
  ...girdles(curve, ctx).map((ovals) => ({ ovals, isNeck: false })),
];

/** The trunk behind other parts and in front of them. */
export interface TrunkBody {
  readonly pieces: readonly TrunkPiece[];
  /**
   * The same in few pieces, one for each bone and the girdles: what it covers of something behind it. In the hollow of a
   * bend they reach a little farther out than the trunk does, by less than can be seen.
   */
  readonly cover: readonly (readonly Oval[])[];
}

export const trunkBody = (ctx: RenderContext): TrunkBody => {
  const curve = curveOf(ctx);
  const joints = curve.filter((_, i) => i % STATIONS_PER_BONE === 0);
  const cover = [...joints.slice(1).map((oval, i) => [joints[i] as Oval, oval]), ...girdles(curve, ctx)];
  return { pieces: piecesAlong(curve, ctx), cover };
};

/**
 * Only for a style with a body. It has the colour of the right side, like the spine of a line figure. A filled one that is
 * interrupted has the path `withGaps` instead of its own.
 */
export const trunkShape = (ctx: RenderContext, withGaps?: string): SvgNode => {
  const { style, proj } = ctx;
  const { body, stroke, strokeWidth } = style.figure;
  const pieces = piecesAlong(curveOf(ctx), ctx);
  const shape = (margin: number): string => pieces.map(({ ovals }) => hullPath(ovals, margin)).join('');
  if (body === 'solid') {
    return group({}, [el('path', { 'data-part': 'torso', d: withGaps ?? shape(0), fill: stroke }), ...musclePatches('torso', ctx)]);
  }

  const halfLine = (strokeWidth * proj.s) / 2;
  return group({}, [
    el('path', { 'data-part': 'torso', d: shape(halfLine), fill: stroke }),
    el('path', { 'data-part': 'torso-inside', d: shape(-halfLine), fill: style.background }),
    ...musclePatches('torso', ctx),
    ...limbOpenings(ctx),
  ]);
};
