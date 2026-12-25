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
import { LIMB_RADII, type TrunkSection } from '../../core/body.js';
import { QUAT_IDENTITY, rotateVec3 } from '../../core/quat.js';
import type { BoneId } from '../../core/types.js';
import { sub, type Vec2 } from '../../core/vec2.js';
import { add3, scale3, type Vec3 } from '../../core/vec3.js';
import type { RenderContext } from '../context.js';
import { pictureProjector } from '../in-picture.js';
import { el, group, type SvgNode } from '../svg.js';
import { hullPath, type Oval } from './hull.js';
import { limbOpenings } from './limbs.js';
import { spineCurve, type Station, STATIONS_PER_BONE } from './spine-curve.js';

const ovalOf = ({ centre, orientation, section }: Station, ctx: RenderContext): Oval => {
  const inPicture = pictureProjector(ctx);
  const middle = inPicture(centre);
  const halfAxis = (atRest: Vec3): Vec2 =>
    sub(inPicture(add3(centre, rotateVec3(orientation, scale3(atRest, ctx.skeleton.scale)))), middle);
  const { side, up, front }: TrunkSection = section;
  return { centre: middle, halfAxes: [halfAxis([side, 0, 0]), halfAxis([0, up, 0]), halfAxis([0, 0, front])] };
};

/** The ball in which an arm or a leg begins. It is the same from all sides, so its frame does not matter. */
const ballOf = (limb: BoneId, ctx: RenderContext): Oval => {
  const radius = LIMB_RADII[limb]?.start;
  if (radius === undefined) throw new Error(`The body table has no radius for ${limb}`);
  const centre = ctx.skeleton.source.bones[limb].start;
  return ovalOf({ centre, orientation: QUAT_IDENTITY, section: { side: radius, front: radius, up: radius } }, ctx);
};

/** Where on the curve the girdles hold on to the trunk, counted in bones from the hips. */
const PELVIS_TOP = 0.5;
const ARMPIT = 2.5;
const NECK_ROOT = 3.5;

/** The convex pieces of the trunk, each as the ovals that one band holds together. */
export const trunkPieces = (ctx: RenderContext): readonly (readonly Oval[])[] => {
  const curve = spineCurve(ctx.skeleton.source).map((station) => ovalOf(station, ctx));
  const at = (bones: number): Oval => curve[bones * STATIONS_PER_BONE] as Oval;
  return [
    ...curve.slice(1).map((oval, i) => [curve[i] as Oval, oval]),
    [ballOf('thighL', ctx), ballOf('thighR', ctx), at(0), at(PELVIS_TOP)],
    [ballOf('upperArmL', ctx), at(ARMPIT), at(NECK_ROOT)],
    [ballOf('upperArmR', ctx), at(ARMPIT), at(NECK_ROOT)],
  ];
};

/** Only for a style with a body. It has the colour of the right side, like the spine of a line figure. */
export const trunkShape = (ctx: RenderContext): SvgNode => {
  const { style, proj } = ctx;
  const { body, stroke, strokeWidth } = style.figure;
  const pieces = trunkPieces(ctx);
  const shape = (margin: number): string => pieces.map((ovals) => hullPath(ovals, margin)).join('');
  if (body === 'solid') return el('path', { 'data-part': 'torso', d: shape(0), fill: stroke });

  const halfLine = (strokeWidth * proj.s) / 2;
  return group({}, [
    el('path', { 'data-part': 'torso', d: shape(halfLine), fill: stroke }),
    el('path', { 'data-part': 'torso-inside', d: shape(-halfLine), fill: style.background }),
    ...limbOpenings(ctx),
  ]);
};
