/**
 * The gap in a filled body. Where a part of the body runs in front of another one, the one behind keeps clear of it, so that
 * an arm can be seen on a trunk of the same colour. The gap is taken out of the shape behind for good, so it is a real one
 * on every ground (`convex.ts`).
 *
 * An outlined body has none: there the line round the part in front already parts it from what is behind, and a gap
 * beside two lines that run along each other would only break one of them into dashes.
 *
 * Two parts that meet at a joint are one shape there, so the one in front keeps the other clear only past the ball in which
 * they meet. The trunk does not cut off the arm or the leg that grows out of it, nor a forearm its hand.
 */
import { LIMB_RADII } from '../../core/body.js';
import type { BoneId } from '../../core/types.js';
import { dist, lerp } from '../../core/vec2.js';
import type { RenderContext } from '../context.js';
import { headOutline, headShape } from '../head-shape.js';
import { CLOSE, polyline } from '../path.js';
import { areApart, type Corners, type Outline, outlineOf } from './convex.js';
import { handOrFootPieces, isHandOrFoot } from './hands-feet.js';
import { hullOutlines, type Oval } from './hull.js';
import { limbTaper, reversed } from './limbs.js';
import { type Cover, type Piece, remainderOf } from './remainder.js';
import { type Disc, type Taper, taperBeyond, taperOutline } from './taper.js';
import { trunkBody } from './trunk.js';

/** What is drawn in one go: a segment of an arm or a leg, a hand or a foot, the head or the trunk. */
export type PartId = BoneId | 'torso';

/**
 * What is left of a part behind has to be this many gaps wide to be drawn. A person sees a strip as narrow as the gap beside
 * it as a second line or a fault of the printer, and not as a piece of an arm. Found by looking: at 1 there are still dots
 * beside the knees of a seated figure, and at 2 the trunk loses pieces that belong to it.
 */
const NARROWEST = 1.5;

const discOf = ({ centre, radius }: Disc): Oval => ({ centre, halfAxes: [[radius, 0], [0, radius], [0, 0]] });

/** The outlines of one convex piece, one for each margin. */
type OutlinesAt = (margins: readonly number[]) => Corners[];

const hullAt = (ovals: readonly Oval[]): OutlinesAt => (margins) => hullOutlines(ovals, margins);

const headAt = (ctx: RenderContext): OutlinesAt => {
  const { centre, across, down } = headOutline(headShape(ctx));
  return hullAt([{ centre, halfAxes: [across, down, [0, 0]] }]);
};

const taperAt = (taper: Taper): OutlinesAt => (margins) => margins.map((margin) => taperOutline(taper, margin));

interface OwnPiece {
  readonly at: OutlinesAt;
  readonly isNeck: boolean;
}

/** A part as convex pieces: those it is drawn with, and those with which it covers others. */
interface Body {
  readonly pieces: readonly OwnPiece[];
  readonly cover: readonly OutlinesAt[];
}

const bodyOf = (part: PartId, ctx: RenderContext): Body => {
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
  return { pieces: plain(cover), cover };
};

/** The cover of one piece. The gap is the first margin, and what is too narrow to be drawn comes on top of it. */
const coverOf = (at: OutlinesAt, gap: number): Cover => {
  const band = NARROWEST * gap;
  const [narrow, wide] = at([gap, gap + band]).map(outlineOf) as [Outline, Outline];
  return { narrow, wide, band, hiding: narrow };
};

/**
 * A part as its neighbour behind it sees it. In the joint the two are one, so there is no gap: it opens on the way out of the
 * ball in which they meet, from nothing to its full width. A part too short to come out of the ball has none.
 */
const coverFromJoint = (front: PartId, joint: 'start' | 'end', gap: number, ctx: RenderContext): Cover[] => {
  const whole = front === 'torso' ? null : limbTaper(front, ctx);
  if (whole === null) return [];
  const taper = joint === 'start' ? whole : reversed(whole);
  const { from, to } = taper;
  const beyond = taperBeyond(taper, from.radius + 2 * gap);
  if (beyond === null) return [];
  const share = Math.min((2 * from.radius) / dist(from.centre, to.centre), 1);
  const opened: Disc = { centre: lerp(from.centre, to.centre, share), radius: from.radius + (to.radius - from.radius) * share };
  const closed: Disc = { centre: from.centre, radius: Math.max(from.radius - 2 * gap, 0) };
  return [{ ...coverOf(hullAt([closed, opened, to].map(discOf)), gap), hiding: outlineOf(taperOutline(beyond, gap)) }];
};

/** The part that this one grows out of. */
const parentOf = (part: PartId, ctx: RenderContext): PartId | null => {
  const parent = ctx.skeleton.source.rig.bones.find(({ id }) => id === part)?.parent;
  if (parent === undefined || parent === null) return null;
  return LIMB_RADII[parent] === undefined ? 'torso' : parent;
};

/** A part with its covers. Each is worked out once, because most parts are in front of several. */
interface Figure extends Body {
  readonly part: PartId;
  readonly parent: PartId | null;
  readonly covers: readonly Cover[];
}

/** The covers of one part in front of another one, without those that are nowhere near it. */
const coversOver = (behind: Figure, front: Figure, gap: number, ctx: RenderContext): readonly Cover[] => {
  const isNear = ({ narrow }: Cover): boolean => behind.covers.some((own) => !areApart(own.narrow.box, narrow.box));
  if (front.part !== 'head' && front.parent === behind.part) return coverFromJoint(front.part, 'start', gap, ctx);
  if (behind.parent === front.part) return coverFromJoint(front.part, 'end', gap, ctx);
  return front.covers.filter(isNear);
};

/** The convex pieces of a part with what hides each. The head sits on the neck, so it hides the rest of the trunk and not that. */
const piecesOf = (behind: Figure, fronts: readonly Figure[], gap: number, ctx: RenderContext): Piece[] => {
  const over = (figures: readonly Figure[]): readonly Cover[] => figures.flatMap((front) => coversOver(behind, front, gap, ctx));
  const beside = over(fronts.filter(({ part }) => part !== 'head'));
  const all = [...beside, ...over(fronts.filter(({ part }) => part === 'head'))];
  if (all.length === 0) return [];
  return behind.pieces.map(({ at, isNeck }) => ({ outline: outlineOf(at([0])[0] as Corners), covers: isNeck ? beside : all }));
};

const pathOf = (outlines: readonly Corners[]): string => outlines.map((corners) => polyline(corners) + CLOSE).join('');

/**
 * The paths of the parts of a filled body that have a gap, because a later part runs in front of them. The parts come from
 * the farthest to the nearest. The head stays whole. A part that nothing hides keeps its own smooth path.
 */
export const interruptedPaths = (parts: readonly PartId[], ctx: RenderContext): ReadonlyMap<PartId, string> => {
  const gap = ctx.style.figure.occlusionGap * ctx.proj.s;
  const figures = parts.map((part): Figure => {
    const body = bodyOf(part, ctx);
    return { part, parent: parentOf(part, ctx), ...body, covers: body.cover.map((at) => coverOf(at, gap)) };
  });
  return new Map(figures.flatMap((behind, i): [PartId, string][] => {
    if (behind.part === 'head') return [];
    const left = remainderOf(piecesOf(behind, figures.slice(i + 1), gap, ctx));
    return left === null ? [] : [[behind.part, pathOf(left)]];
  }));
};
