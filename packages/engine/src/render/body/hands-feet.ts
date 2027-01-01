/**
 * Hands and feet with a shape: a palm with a thumb beside it, a sole with heel and toes. They are flat bodies in the frame
 * of their bone, so the roll of the bone turns them, and the picture is what the camera sees of them.
 *
 * Each is made of convex pieces that overlap (`core/body.ts`). As the parts of one path they are one shape.
 */
import { type ConvexPiece, HAND_AND_FOOT_PIECES } from '../../core/body.js';
import { partOnBone } from '../../core/ellipsoid.js';
import type { BoneId } from '../../core/types.js';
import type { RenderContext } from '../context.js';
import { ovalOf } from './ellipsoid.js';
import { hullPath, type Oval } from './hull.js';

const piecesOf = (id: BoneId): readonly ConvexPiece[] => HAND_AND_FOOT_PIECES[id] ?? [];

export const isHandOrFoot = (id: BoneId): boolean => piecesOf(id).length > 0;

const ovalsOf = (id: BoneId, piece: ConvexPiece, ctx: RenderContext): Oval[] => {
  const { bones, scale } = ctx.skeleton.source;
  return piece.map((part) => ovalOf(partOnBone(bones[id], part, scale), ctx));
};

/** The outline of a hand or a foot. */
export const handOrFootPath = (id: BoneId, ctx: RenderContext): string => handOrFootPieces(id, ctx).map(hullPath).join('');

/** The convex pieces of a hand or a foot, each as the ovals that one band holds together. */
export const handOrFootPieces = (id: BoneId, ctx: RenderContext): Oval[][] => piecesOf(id).map((piece) => ovalsOf(id, piece, ctx));
