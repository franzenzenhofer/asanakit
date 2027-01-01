/**
 * The gap in a filled body. Where a part of the body runs in front of another one, the one behind keeps clear of it, so that
 * an arm can be seen on a trunk of the same colour. The gap is taken out of the shape behind for good, so it is a real one
 * on every ground (`region.ts`, `remainder.ts`).
 *
 * An outlined body has none: there the line round the part in front already parts it from what is behind, and a gap
 * beside two lines that run along each other would only break one of them into dashes.
 *
 * Two parts that meet at a joint are one shape there, so the one in front keeps the other clear only past the ball in which
 * they meet. The trunk does not cut off the arm or the leg that grows out of it, nor a forearm its hand.
 */
import { LIMB_RADII } from '../../core/body.js';
import { dist, lerp } from '../../core/vec2.js';
import type { RenderContext } from '../context.js';
import { CLOSE, polyline } from '../path.js';
import { areApart, type Corners, type Outline, outlineOf, sharedBy } from './convex.js';
import { limbTaper, reversed } from './limbs.js';
import { type Body, bodyOf, discOf, hullAt, type OutlinesAt, type PartId } from './parts.js';
import { type Cover, type Island, remainderOf, wholeIslands } from './remainder.js';
import { isSmall, isSplinter, type Piece, withoutScraps } from './scraps.js';
import { type Disc, taperBeyond, taperOutline } from './taper.js';
import { goingOn, shapeAround } from './uncovered.js';

/**
 * What is left of a part behind has to be this many gaps wide to be drawn. A person sees a strip as narrow as the gap beside
 * it as a second line or a fault of the printer, and not as a piece of an arm.
 */
const NARROWEST = 1.5;

/** Each outline is this much larger than the one before it, in gaps, so that no two have an edge in common (`region.ts`). */
const OWN_MARGIN = 1e-5;

/** More than any part has outlines. */
const OUTLINES_OF_A_PART = 64;

/** So much smaller, in gaps, is the ball of a joint in a cover, that even its wide size stays inside the joint. */
const CLOSED = 2 * (1 + NARROWEST);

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
const coverFromJoint = ({ part, gap }: Figure, joint: 'start' | 'end', ctx: RenderContext): Cover[] => {
  const whole = part === 'torso' ? null : limbTaper(part, ctx);
  if (whole === null) return [];
  const taper = joint === 'start' ? whole : reversed(whole);
  const { from, to } = taper;
  const beyond = taperBeyond(taper, from.radius + 2 * gap);
  if (beyond === null) return [];
  const share = Math.min((2 * from.radius) / dist(from.centre, to.centre), 1);
  const opened: Disc = { centre: lerp(from.centre, to.centre, share), radius: from.radius + (to.radius - from.radius) * share };
  const closed: Disc = { centre: from.centre, radius: Math.max(from.radius - CLOSED * gap, 0) };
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
  /** One for each of its pieces. */
  readonly outlines: readonly Outline[];
  readonly covers: readonly Cover[];
  /** The gap round it: that of the style and the margin of its own. */
  readonly gap: number;
}

/** The covers of one part in front of another one, without those that are nowhere near it. */
const coversOver = (behind: Figure, front: Figure, ctx: RenderContext): readonly Cover[] => {
  const isNear = ({ narrow }: Cover): boolean => behind.covers.some((own) => !areApart(own.narrow.box, narrow.box));
  if (front.part !== 'head' && front.parent === behind.part) return coverFromJoint(front, 'start', ctx);
  if (behind.parent === front.part) return coverFromJoint(front, 'end', ctx);
  return front.covers.filter(isNear);
};

/** What is left of a part behind these, or null if none of them hides any of it. */
const islandsOf = (behind: Figure, fronts: readonly Figure[], ctx: RenderContext): Island[] | null => {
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

const pathOf = (outlines: readonly Corners[]): string => outlines.map((corners) => polyline(corners) + CLOSE).join('');

/** How many units of the picture one stature is. */
const statureOf = ({ proj, skeleton }: RenderContext): number => proj.s * skeleton.scale;

const figuresOf = (parts: readonly PartId[], ctx: RenderContext): Figure[] => {
  const gap = ctx.style.figure.occlusionGap * ctx.proj.s;
  return parts.map((part, place) => {
    const body = bodyOf(part, ctx);
    const own = (i: number): number => (place * OUTLINES_OF_A_PART + i) * OWN_MARGIN * gap;
    return {
      part, parent: parentOf(part, ctx), ...body, gap: gap + own(0),
      outlines: body.pieces.map(({ at }, i) => outlineOf(at([own(i)])[0] as Corners)),
      covers: body.cover.map((at, i) => coverOf(at, gap + own(i))),
    };
  });
};

/** What is left of every part that others run in front of. */
type Remains = ReadonlyMap<PartId, readonly Island[]>;

/** What is drawn of every part, as pieces that know the part they grow out of. The head has none, because nothing is cut off it. */
const piecesOf = (figures: readonly Figure[], left: Remains): Piece[] => {
  const islands = new Map(figures.map(({ part, outlines }) => [part, left.get(part) ?? wholeIslands(outlines)]));
  const pieces = figures.flatMap(({ part, parent }) => (islands.get(part) ?? []).map((island) => ({ part, parent, island })));
  return pieces.map(({ parent, island }) => ({ island, parents: pieces.filter(({ part }) => part === parent).map((one) => one.island) }));
};

/** What is left of each part behind the ones that were in front of it, so that nothing is worked out twice for one picture. */
type Known = Map<PartId, { readonly fronts: readonly Figure[]; readonly islands: readonly Island[] | null; readonly splinters: readonly Island[] }>;

const islandsWithout = (figure: Figure, fronts: readonly Figure[], known: Known, ctx: RenderContext): readonly Island[] | null => {
  const before = known.get(figure.part);
  if (before?.fronts.length === fronts.length && before.fronts.every((front, i) => front === fronts[i])) return before.islands;
  const all = figure.part === 'head' ? null : islandsOf(figure, fronts, ctx);
  const splinters = all?.filter((island) => isSplinter(island, statureOf(ctx))) ?? [];
  const islands = all?.filter((island) => !splinters.includes(island)) ?? null;
  known.set(figure.part, { fronts: [...fronts], islands, splinters });
  return islands;
};

/**
 * From the nearest part to the farthest, because one of which nothing is drawn hides nothing either: the gap round a hand that
 * nobody sees would be a hole in the trunk behind it.
 */
const remainsOf = (figures: readonly Figure[], known: Known, ctx: RenderContext): Remains => {
  const left = new Map<PartId, readonly Island[]>();
  const fronts: Figure[] = [];
  for (const figure of figures.toReversed()) {
    const islands = islandsWithout(figure, fronts, known, ctx);
    if (islands !== null) left.set(figure.part, islands);
    if (islands?.length !== 0) fronts.unshift(figure);
  }
  return left;
};

/** The same without scraps. Where all that is left of a part is one, it is as if the part were not there. */
const readableRemainsOf = (figures: readonly Figure[], ctx: RenderContext, known: Known): Remains => {
  const left = remainsOf(figures, known, ctx);
  if (![...left.values()].flat().some((island) => isSmall([island], statureOf(ctx)))) return left;
  const drawn = withoutScraps(piecesOf(figures, left), statureOf(ctx));
  const readable = new Map([...left].map(([part, islands]) => [part, islands.filter((island) => drawn.has(island))]));
  const gone = [...readable].filter(([part, islands]) => islands.length === 0 && left.get(part)?.length !== 0).map(([part]) => part);
  if (gone.length === 0) return readable;
  const rest = readableRemainsOf(figures.filter(({ part }) => !gone.includes(part)), ctx, known);
  return new Map([...rest, ...gone.map((part) => [part, []] as const)]);
};

/** What is left of a part under the scraps of another one that is drawn elsewhere, as if that one were not in front of it. */
const comesForward = (behind: Figure, { scraps, fronts }: { readonly scraps: readonly Island[]; readonly fronts: readonly Figure[] }, ctx: RenderContext): Island[] =>
  scraps.flatMap((scrap) => {
    const ground = outlineOf(shapeAround(scrap.shore, (1 + NARROWEST) * behind.gap)([0])[0] ?? []);
    return behind.outlines.flatMap((outline, i) => {
      const under = sharedBy(outline, ground);
      if (under === null) return [];
      const piece = { ...behind, outlines: [under], pieces: behind.pieces.slice(i, i + 1) };
      return islandsOf(piece, fronts, ctx) ?? wholeIslands([under]);
    });
  });

/** A part that covers only where it is drawn. Parts that meet in a joint are one there, so for those it covers nothing. */
const whereDrawn = (front: Figure, behind: Figure, islands: readonly Island[]): Figure[] =>
  front.parent === behind.part || behind.parent === front.part
    ? []
    : [{ ...front, covers: islands.map(({ shore }) => coverOf(shapeAround(shore, NARROWEST * front.gap), front.gap)) }];

/** The remains with what lies behind the scraps of parts that are drawn elsewhere. */
const withoutHoles = (figures: readonly Figure[], left: Remains, known: Known, ctx: RenderContext): Remains => {
  const drawn = figures.filter(({ part }) => left.get(part)?.length !== 0);
  const all = new Map(left);
  drawn.forEach((front, place) => {
    const { islands, splinters } = known.get(front.part) ?? { islands: null, splinters: [] };
    const scraps = [...splinters, ...(islands ?? []).filter((island) => left.get(front.part)?.includes(island) === false)];
    if (scraps.length === 0) return;
    drawn.slice(0, place).forEach((behind, i) => {
      const own = all.get(behind.part);
      if (own === undefined) return;
      const fronts = drawn.slice(i + 1).flatMap((other) => (other === front ? whereDrawn(front, behind, left.get(front.part) ?? []) : [other]));
      all.set(behind.part, [...own, ...goingOn(comesForward(behind, { scraps, fronts }, ctx), own)]);
    });
  });
  return all;
};

/**
 * The paths of the parts of a filled body that have a gap, because a later part runs in front of them. The parts come from
 * the farthest to the nearest. The head stays whole. A part that nothing hides keeps its own smooth path.
 */
export const interruptedPaths = (parts: readonly PartId[], ctx: RenderContext): ReadonlyMap<PartId, string> => {
  const figures = figuresOf(parts, ctx);
  const known: Known = new Map();
  const remains = withoutHoles(figures, readableRemainsOf(figures, ctx, known), known, ctx);
  return new Map([...remains].map(([part, islands]) => [part, pathOf(islands.flatMap(({ outlines }) => outlines))]));
};
