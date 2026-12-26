/**
 * Hands and feet with a shape: a palm with a thumb beside it, a sole with heel and toes. They are flat bodies in the frame
 * of their bone, so the roll of the bone turns them, and the picture is what the camera sees of them.
 *
 * Each is made of convex pieces that overlap (`core/body.ts`). As the parts of one path they are one shape.
 */
import { type BodyPart, bodyPoint, type ConvexPiece, type EllipsoidRadii, HAND_AND_FOOT_PIECES, HEEL_PAD } from '../../core/body.js';
import type { BoneId } from '../../core/types.js';
import { dot, type Vec2 } from '../../core/vec2.js';
import { scale3 } from '../../core/vec3.js';
import type { RenderContext } from '../context.js';
import { ovalOf } from './ellipsoid.js';
import { hullPath, type Oval, reachOf } from './hull.js';

const piecesOf = (id: BoneId): readonly ConvexPiece[] => HAND_AND_FOOT_PIECES[id] ?? [];

export const isHandOrFoot = (id: BoneId): boolean => piecesOf(id).length > 0;

const withRadii = ({ at, radii: { side, up, front } }: BodyPart, change: (radius: number) => number): BodyPart => {
  const radii: EllipsoidRadii = { side: change(side), up: change(up), front: change(front) };
  return { at, radii };
};

const ovalsOf = (id: BoneId, piece: ConvexPiece, ctx: RenderContext): Oval[] => {
  const { bones, scale } = ctx.skeleton.source;
  const { orientation } = bones[id];
  return piece.map(({ at, radii }) => ovalOf({ centre: bodyPoint(bones[id], at, scale), orientation, radii }, ctx));
};

/** The outline of a hand or a foot, moved outward by `margin`. */
export const handOrFootPath = (id: BoneId, margin: number, ctx: RenderContext): string =>
  handOrFootPieces(id, ctx).map((ovals) => hullPath(ovals, margin)).join('');

/** The convex pieces of a hand or a foot, each as the ovals that one band holds together. */
export const handOrFootPieces = (id: BoneId, ctx: RenderContext): Oval[][] => piecesOf(id).map((piece) => ovalsOf(id, piece, ctx));

/**
 * A part without the half of the line that lies on it. A hand seen from its edge is thinner than some lines: then nothing
 * is left of its thickness. An outline moved inward by more than it is thick would turn inside out instead.
 */
const withoutLine = (part: BodyPart, { style, skeleton }: RenderContext): BodyPart => {
  const halfLine = style.figure.strokeWidth / 2 / skeleton.scale;
  return withRadii(part, (radius) => Math.max(radius - halfLine, 0));
};

/** The room inside the line round a hand or a foot. */
export const handOrFootInside = (id: BoneId, ctx: RenderContext): string =>
  piecesOf(id).map((piece) => hullPath(ovalsOf(id, piece.map((part) => withoutLine(part, ctx)), ctx), 0)).join('');

/** How far the heel lies up the shin in the picture, from the ankle in this direction of length 1. A hand has none. */
export const heelReach = (id: BoneId, ankle: Vec2, up: Vec2, ctx: RenderContext): number =>
  id !== 'footL' && id !== 'footR' ? 0 : Math.max(...ovalsOf(id, [HEEL_PAD], ctx).map((heel) => reachOf(heel, up) - dot(ankle, up)));

/** How much of the way from the joint into the hand or foot is opened: past the ends of the lines of the limb, no farther. */
const OPENED = 0.5;

/**
 * The paper to lay down where the forearm or the shin ends in a hand or a foot, so that its lines do not run on into it.
 * It is the first piece drawn together toward the joint, so it lies inside that piece from every camera.
 */
export const handOrFootOpening = (id: BoneId, ctx: RenderContext): string => {
  const [joint, ...others] = (piecesOf(id)[0] ?? []).map((part) => withoutLine(part, ctx));
  if (joint === undefined) throw new Error(`The body table has no hand or foot for ${id}`);
  const near = others.map((part) => withRadii({ ...part, at: scale3(part.at, OPENED) }, (radius) => radius * OPENED));
  return hullPath(ovalsOf(id, [joint, ...near], ctx), 0);
};
