/**
 * A part of a filled body as the others see it: the covers by which it keeps them clear of itself, and what it leaves of one behind it.
 */
import { LIMB_RADII } from '../../core/body.js';
import { dist, lerp } from '../../core/vec2.js';
import type { RenderContext } from '../context.js';
import { areApart, type Corners, type Outline, outlineOf, sharedBy } from './convex.js';
import { limbTaper, reversed } from './limbs.js';
import { type Body, bodyOf, discOf, hullAt, type OutlinesAt, type PartId } from './parts.js';
import type { IsOver } from './pile.js';
import { type Cover, type Island, remainderOf, wholeIslands } from './remainder.js';
import { type Disc, type Taper, taperBeyond, taperOutline } from './taper.js';

/**
 * What is left of a part behind has to be this many gaps wide to be drawn. A person sees a strip as narrow as the gap beside
 * it as a second line or a fault of the printer, and not as a piece of an arm.
 */
export const NARROWEST = 1.5;

/** Each outline is this much larger than the one before it, in gaps, so that no two have an edge in common (`region.ts`). */
const OWN_MARGIN = 1e-5;

/** More than any part has outlines. */
const OUTLINES_OF_A_PART = 64;

/** So much smaller, in gaps, is the ball of a joint in a cover, that even its wide size stays inside the joint. */
const CLOSED = 2 * (1 + NARROWEST);

/** The cover of one piece. The gap is the first margin, and what is too narrow to be drawn comes on top of it. */
export const coverOf = (at: OutlinesAt, gap: number, band = NARROWEST * gap): Cover => {
  const [narrow, wide] = at([gap, gap + band]).map(outlineOf) as [Outline, Outline];
  return { narrow, wide, band, hiding: narrow };
};

/**
 * A part as its neighbour behind it sees it. In the joint the two are one, so there is no gap: it opens on the way out of the
 * ball in which they meet, from nothing to its full width. A part too short to come out of the ball has none.
 */
export const openingFrom = ({ part, gap }: Figure, joint: 'start' | 'end', ctx: RenderContext): { readonly at: OutlinesAt; readonly beyond: Taper } | null => {
  const whole = part === 'torso' ? null : limbTaper(part, ctx);
  if (whole === null) return null;
  const taper = joint === 'start' ? whole : reversed(whole);
  const { from, to } = taper;
  const beyond = taperBeyond(taper, from.radius + 2 * gap);
  if (beyond === null) return null;
  const share = Math.min((2 * from.radius) / dist(from.centre, to.centre), 1);
  const opened: Disc = { centre: lerp(from.centre, to.centre, share), radius: from.radius + (to.radius - from.radius) * share };
  const closed: Disc = { centre: from.centre, radius: Math.max(from.radius - CLOSED * gap, 0) };
  return { at: hullAt([closed, opened, to].map(discOf)), beyond };
};

const coverFromJoint = (front: Figure, joint: 'start' | 'end', ctx: RenderContext): Cover[] => {
  const opening = openingFrom(front, joint, ctx);
  return opening === null ? [] : [{ ...coverOf(opening.at, front.gap), hiding: outlineOf(taperOutline(opening.beyond, front.gap)) }];
};

/** The part that this one grows out of. */
const parentOf = (part: PartId, ctx: RenderContext): PartId | null => {
  const parent = ctx.skeleton.source.rig.bones.find(({ id }) => id === part)?.parent;
  if (parent === undefined || parent === null) return null;
  return LIMB_RADII[parent] === undefined ? 'torso' : parent;
};

/** A part with its covers. They are worked out once, because most parts are in front of several, and not before they are asked for. */
export interface Figure extends Body {
  readonly part: PartId;
  readonly parent: PartId | null;
  /** One for each of its pieces. */
  readonly outlines: readonly Outline[];
  readonly covers: () => readonly Cover[];
  /** The gap round it: that of the style and the margin of its own. */
  readonly gap: number;
}

/** The parts of a body, from the farthest to the nearest, and which of two of them lies over the other. */
export interface Stack {
  readonly figures: readonly Figure[];
  readonly isOver: IsOver;
}

/** The covers of one part in front of another one, without those that are nowhere near it. */
const coversOver = (behind: Figure, front: Figure, ctx: RenderContext): readonly Cover[] => {
  const isNear = ({ narrow }: Cover): boolean => behind.outlines.some((own) => !areApart(own.box, narrow.box));
  if (front.part !== 'head' && front.parent === behind.part) return coverFromJoint(front, 'start', ctx);
  if (behind.parent === front.part) return coverFromJoint(front, 'end', ctx);
  return front.covers().filter(isNear);
};

/** What is left of a part behind these, or null if none of them hides any of it. */
export const islandsOf = (behind: Figure, fronts: readonly Figure[], ctx: RenderContext): Island[] | null => {
  const over = (figures: readonly Figure[]): readonly Cover[] => figures.flatMap((front) => coversOver(behind, front, ctx));
  const beside = over(fronts.filter(({ part }) => part !== 'head'));
  const all = [...beside, ...over(fronts.filter(({ part }) => part === 'head'))];
  if (all.length === 0) return null;
  // The head sits on the neck, so it hides the rest of the trunk and not that.
  const [neck, rest] = [true, false].map((isNeck) => behind.outlines.filter((_, i) => behind.pieces[i]?.isNeck === isNeck)) as [Outline[], Outline[]];
  const [ofNeck, ofRest] = [remainderOf(neck, beside), remainderOf(rest, all)];
  if (ofNeck === null && ofRest === null) return null;
  return [...(ofRest ?? wholeIslands(rest)), ...(ofNeck ?? wholeIslands(neck))];
};

export const figuresOf = (parts: readonly PartId[], ctx: RenderContext): Figure[] => {
  const gap = ctx.style.figure.occlusionGap * ctx.proj.s;
  return parts.map((part, place) => {
    const body = bodyOf(part, ctx);
    const own = (i: number): number => (place * OUTLINES_OF_A_PART + i) * OWN_MARGIN * gap;
    let covers: readonly Cover[] | null = null;
    return {
      part, parent: parentOf(part, ctx), ...body, gap: gap + own(0),
      outlines: body.pieces.map(({ at }, i) => outlineOf(at([own(i)])[0] as Corners)),
      covers: () => (covers ??= body.cover.map((at, i) => coverOf(at, gap + own(i)))),
    };
  });
};

/** What is drawn of a part in these places when only some of the others are in front of it. */
export const comesForward = (behind: Figure, { grounds, fronts }: { readonly grounds: readonly Outline[]; readonly fronts: readonly Figure[] }, ctx: RenderContext): Island[] =>
  grounds.flatMap((ground) => behind.outlines.flatMap((outline, i) => {
    const under = sharedBy(outline, ground);
    if (under === null) return [];
    const piece = { ...behind, outlines: [under], pieces: behind.pieces.slice(i, i + 1) };
    return islandsOf(piece, fronts, ctx) ?? wholeIslands([under]);
  }));
