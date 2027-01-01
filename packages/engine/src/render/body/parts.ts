/** The parts of a filled body as convex shapes of corners. What has a gap (`interrupted.ts`) and what the body hides are told from them. */
import type { BoneId } from '../../core/types.js';
import { add, dist, lerp, scale } from '../../core/vec2.js';
import type { RenderContext } from '../context.js';
import { headOutline, headShape } from '../head-shape.js';
import type { Corners, Outline } from './convex.js';
import { outlineOf } from './convex.js';
import { handOrFootPieces, isHandOrFoot } from './hands-feet.js';
import { hullOutlines, type Oval } from './hull.js';
import { archOf, limbTaper } from './limbs.js';
import { type Disc, type Taper, taperOutline } from './taper.js';
import { trunkBody } from './trunk.js';

/** What is drawn in one go: a segment of an arm or a leg, a hand or a foot, the head or the trunk. */
export type PartId = BoneId | 'torso';

export const discOf = ({ centre, radius }: Disc): Oval => ({ centre, halfAxes: [[radius, 0], [0, radius], [0, 0]] });

/** The outlines of one convex piece, one for each margin. */
export type OutlinesAt = (margins: readonly number[]) => Corners[];

export const hullAt = (ovals: readonly Oval[]): OutlinesAt => (margins) => hullOutlines(ovals, margins);

const headAt = (ctx: RenderContext): OutlinesAt => {
  const { centre, across, down } = headOutline(headShape(ctx));
  return hullAt([{ centre, halfAxes: [across, down, [0, 0]] }]);
};

/** A piece with corners. Each moves away from the middle, and toward it by half the way at the most, so a thin piece never turns inside out. */
const cornersAt = (corners: Corners): OutlinesAt => {
  const middle = scale(corners.reduce(add, [0, 0]), 1 / corners.length);
  return (margins) => margins.map((margin) => corners.map((corner) => {
    const away = dist(middle, corner);
    return lerp(middle, corner, away === 0 ? 1 : Math.max(1 + margin / away, 0.5));
  }));
};

const taperAt = (taper: Taper): OutlinesAt => (margins) => margins.map((margin) => taperOutline(taper, margin));

interface OwnPiece {
  readonly at: OutlinesAt;
  readonly isNeck: boolean;
  /** Whether it is a piece of the arch that a thigh has beside the trunk. */
  readonly isArch?: boolean;
}

/** A part as convex pieces: those it is drawn with, and those with which it covers others. */
export interface Body {
  readonly pieces: readonly OwnPiece[];
  readonly cover: readonly OutlinesAt[];
}

export const bodyOf = (part: PartId, ctx: RenderContext): Body => {
  const plain = (all: readonly OutlinesAt[]): OwnPiece[] => all.map((at) => ({ at, isNeck: false }));
  if (part === 'head') return { pieces: [], cover: [headAt(ctx)] };
  if (part === 'torso') {
    const { pieces, cover } = trunkBody(ctx);
    return { pieces: pieces.map(({ rounds, isNeck }) => ({ at: hullAt(rounds), isNeck })), cover: cover.map(hullAt) };
  }
  if (isHandOrFoot(part)) {
    const pieces = handOrFootPieces(part, ctx);
    return { pieces: plain(pieces.map(hullAt)), cover: [hullAt(pieces.flat())] };
  }
  const taper = limbTaper(part, ctx);
  const cover = taper === null ? [] : [taperAt(taper)];
  const arch = archOf(part, ctx).map(cornersAt);
  return { pieces: [...plain(cover), ...arch.map((at) => ({ at, isNeck: false, isArch: true }))], cover };
};

/** Everything that the figure covers with these bones, if it has a filled body. Each shape is a part or a piece of one. */
export const bodyOutlines = (ctx: RenderContext, bones: readonly BoneId[]): Outline[] => {
  const limbs = ctx.skeleton.source.rig.bones.filter(({ id, group }) => (group === 'arm' || group === 'leg') && bones.includes(id)).map(({ id }) => id);
  const head = ctx.style.head.shape === 'none' ? [] : [headAt(ctx)];
  const pieces = [...limbs, ...(bones.includes('pelvis') ? ['torso' as const] : [])].flatMap((part) => bodyOf(part, ctx).pieces.map(({ at }) => at));
  return [...head, ...pieces].flatMap((at) => at([0]).map(outlineOf));
};
