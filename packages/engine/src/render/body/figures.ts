/**
 * A part of a filled body as the others see it: the covers by which it keeps them clear of itself, and what it leaves of one behind it.
 */
import { LIMB_RADII } from '../../core/body.js';
import { dist, lerp } from '../../core/vec2.js';
import type { RenderContext } from '../context.js';
import { areApart, type Corners, type Outline, outlineOf, sharedBy } from './convex.js';
import { hullAt } from './hull.js';
import { limbTaper, reversed } from './limbs.js';
import { type Body, bodyOf, discOf, type OutlinesAt, type PartId } from './parts.js';
import type { IsOver, Pile } from './pile.js';
import { type Cover, type Island, remainderOf, wholeIslands } from './remainder.js';
import { beyondCap, coveringBeyondCap, hiddenByCap, isCut } from './root-cut.js';
import { type Disc, type Taper, taperBeyond, taperOutline } from './taper.js';

/**
 * What is left of a part behind has to be this many gaps wide to be drawn. Less is a hair on the paper. It is not more, because a
 * whole leg may look out beside an arm by little more than a gap, and a body without its leg is a worse fault than a narrow strip.
 */
export const NARROWEST = 0.5;

/** In gaps: as far a part goes on under one of the other tone, or the paper would shine through between them. */
const UNDER = 0.1;

/** Each outline is this much larger than the one before it, in gaps, so that no two have an edge in common (`region.ts`). */
const OWN_MARGIN = 1e-5;

/** More than any part has outlines. */
const OUTLINES_OF_A_PART = 64;

/** So much smaller, in gaps, is the ball of a joint in a cover, that even its wide size stays inside the joint. */
const CLOSED = 2 * (1 + NARROWEST);

/** The cover of one piece. The gap is the first margin, and what is too narrow to be drawn comes on top of it. */
const coverOf = (at: OutlinesAt, gap: number, band: number): Cover => {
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
  if (opening === null) return [];
  return [{ ...coverOf(opening.at, front.gap, NARROWEST * front.gap), hiding: outlineOf(taperOutline(opening.beyond, front.gap)) }];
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
  readonly tone: string;
  /** Whether it begins at a cut, because the trunk has its near end (`root-cut.ts`). */
  readonly isCut: boolean;
  /** What the cap over its near end hides of it. */
  readonly underCap: readonly Cover[];
  /** What it covers of another one. Beside one of the other tone it has no gap: the tone tells the two apart. */
  readonly coversFor: (behind: Figure) => readonly Cover[];
  /** The gap round it: that of the style and the margin of its own. */
  readonly gap: number;
}

/** The parts of a body, from the farthest to the nearest, and which of two of them lies over the other. */
export interface Stack {
  readonly figures: readonly Figure[];
  readonly isOver: IsOver;
}

/**
 * Whether an upper arm or a thigh points at the camera, so that it does not come out of its own joint. It has no gap then and is one with the
 * trunk. What grows out of it keeps clear of both all round: with no gap in the joint it would have two loose arcs, above and below.
 */
const isLostInTrunk = (limb: Figure, ctx: RenderContext): boolean => limb.parent === 'torso' && openingFrom(limb, 'start', ctx) === null;

/** The covers of one part in front of another one, without those that are nowhere near it. */
const coversOver = (behind: Figure, front: Figure, ctx: RenderContext): readonly Cover[] => {
  const isNear = ({ narrow }: Cover): boolean => behind.outlines.some((own) => !areApart(own.box, narrow.box));
  // Two that meet in a joint are one shape there. Of two tones they are not, and a gap in the one in front would show the other.
  if (behind.tone === front.tone && front.part !== 'head' && front.parent === behind.part && !isLostInTrunk(behind, ctx)) return coverFromJoint(front, 'start', ctx);
  if (behind.tone === front.tone && behind.parent === front.part) return coverFromJoint(front, 'end', ctx);
  return front.coversFor(behind).filter(isNear);
};

/** What is left of a part behind these, or null if none of them hides any of it. */
export const islandsOf = (behind: Figure, fronts: readonly Figure[], ctx: RenderContext): Island[] | null => {
  const over = (figures: readonly Figure[]): readonly Cover[] => figures.flatMap((front) => coversOver(behind, front, ctx));
  const beside = over(fronts.filter(({ part }) => part !== 'head'));
  const all = [...beside, ...over(fronts.filter(({ part }) => part === 'head')), ...behind.underCap];
  if (all.length === 0) return null;
  // The head sits on the neck, so it hides the rest of the trunk and not that.
  const [neck, rest] = [true, false].map((isNeck) => behind.outlines.filter((_, i) => behind.pieces[i]?.isNeck === isNeck)) as [Outline[], Outline[]];
  const [ofNeck, ofRest] = [remainderOf(neck, beside), remainderOf(rest, all)];
  if (ofNeck === null && ofRest === null) return null;
  return [...(ofRest ?? wholeIslands(rest)), ...(ofNeck ?? wholeIslands(neck))];
};

/** The shapes with which a part covers others: in few pieces for those that keep a gap, and as it is drawn for those that go on right up to it. */
export interface Covering {
  readonly clear: readonly OutlinesAt[];
  readonly close: readonly OutlinesAt[];
}

/** The same with its covers, each kind of them worked out when the first part asks for it. */
export const withCovers = (figure: Omit<Figure, 'coversFor'>, { clear, close }: Covering): Figure => {
  const coversOf = (shapes: readonly OutlinesAt[], gap: number): readonly Cover[] => shapes.map((at) => coverOf(at, gap, NARROWEST * figure.gap));
  let [withGap, withNone]: (readonly Cover[] | null)[] = [null, null];
  return {
    ...figure,
    coversFor: ({ tone }) => (tone === figure.tone ? (withGap ??= coversOf(clear, figure.gap)) : (withNone ??= coversOf(close, -UNDER * figure.gap))),
  };
};

/** The same with other covers for the trunk, which goes on under the cap of the limb (`root-cut.ts`). */
const overTrunk = (figure: Figure, close: readonly OutlinesAt[], ctx: RenderContext): Figure => {
  if (!figure.isCut) return figure;
  const beyondIt = withCovers(figure, { clear: [], close: coveringBeyondCap(figure.part, close, ctx) });
  return { ...figure, coversFor: (behind) => (behind.part === 'torso' ? beyondIt : figure).coversFor(behind) };
};

const toneOf = (part: PartId, { style }: RenderContext): string => (part.endsWith('L') ? style.figure.strokeLeft : style.figure.stroke);

const figuresIn = ({ parts }: Pile, ctx: RenderContext): Figure[] => {
  const gap = ctx.style.figure.occlusionGap * ctx.proj.s;
  return parts.map((part, place) => {
    const body = bodyOf(part, ctx);
    const own = (i: number): number => (place * OUTLINES_OF_A_PART + i) * OWN_MARGIN * gap;
    const hidden = hiddenByCap(part, ctx);
    const figure: Omit<Figure, 'coversFor'> = {
      underCap: hidden === null ? [] : [{ ...hidden, hiding: hidden.narrow }],
      part, parent: parentOf(part, ctx), tone: toneOf(part, ctx), isCut: isCut(part, ctx), ...body, gap: gap + own(0),
      outlines: beyondCap(part, body.pieces.map(({ at }, i) => outlineOf(at([own(i)])[0] as Corners)), ctx),
    };
    const apart = (at: OutlinesAt, i: number): OutlinesAt => (margins) => at(margins.map((margin) => margin + own(i)));
    const close = (body.pieces.length > 0 ? body.pieces.map(({ at }) => at) : body.cover).map(apart);
    return overTrunk(withCovers(figure, { clear: body.cover.map(apart), close }), close, ctx);
  });
};

/** A pile belongs to one picture, and the gaps in the body and the shade of the head are both told from its figures. */
const knownFigures = new WeakMap<Pile, readonly Figure[]>();

export const figuresOf = (pile: Pile, ctx: RenderContext): readonly Figure[] => {
  const known = knownFigures.get(pile);
  if (known !== undefined) return known;
  const figures = figuresIn(pile, ctx);
  knownFigures.set(pile, figures);
  return figures;
};

/** What is drawn of a part in these places when only some of the others are in front of it. */
export const comesForward = (behind: Figure, { grounds, fronts }: { readonly grounds: readonly Outline[]; readonly fronts: readonly Figure[] }, ctx: RenderContext): Island[] =>
  grounds.flatMap((ground) => behind.outlines.flatMap((outline, i) => {
    const under = sharedBy(outline, ground);
    if (under === null) return [];
    const piece = { ...behind, outlines: [under], pieces: behind.pieces.slice(i, i + 1) };
    return islandsOf(piece, fronts, ctx) ?? wholeIslands([under]);
  }));
