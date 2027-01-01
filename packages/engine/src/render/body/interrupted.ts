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
import type { RenderContext } from '../context.js';
import { CLOSE, polyline } from '../path.js';
import { type Corners, type Outline, outlineOf } from './convex.js';
import { comesForward, coverOf, type Figure, figuresOf, islandsOf, NARROWEST, type Stack } from './figures.js';
import { isHandOrFoot } from './hands-feet.js';
import { withoutLostArches } from './lost-arch.js';
import type { PartId } from './parts.js';
import type { Pile } from './pile.js';
import { type Island, wholeIslands } from './remainder.js';
import { withRims } from './rims.js';
import { isSmall, isSplinter, type Piece, statureOf, withoutScraps } from './scraps.js';
import { isSpike, type Place } from './spikes.js';
import { closelyLeft } from './tips.js';
import { goingOn, shapeAround } from './uncovered.js';

const pathOf = (outlines: readonly Corners[]): string => outlines.map((corners) => polyline(corners) + CLOSE).join('');

/** What is left of every part that others run in front of. */
type Remains = ReadonlyMap<PartId, readonly Island[]>;

/** The place of a scrap with what the gap round it takes away. */
const groundOf = ({ shore }: Island, behind: Figure): Outline => outlineOf(shapeAround(shore, (1 + NARROWEST) * behind.gap)([0])[0] ?? []);

const isTip = (part: PartId): boolean => part !== 'torso' && isHandOrFoot(part);

/** What is drawn of every part, as pieces that know the part they grow out of. The head has none, because nothing is cut off it. */
const piecesOf = (figures: readonly Figure[], left: Remains): Piece[] => {
  const islands = new Map(figures.map(({ part, outlines }) => [part, left.get(part) ?? wholeIslands(outlines)]));
  const pieces = figures.flatMap(({ part, parent }) => (islands.get(part) ?? []).map((island) => ({ part, parent, island, isTip: isTip(part) })));
  return pieces.map(({ parent, island, isTip: isOfTip }) => ({ island, isTip: isOfTip, parents: pieces.filter(({ part }) => part === parent).map((one) => one.island) }));
};

/** What is left of each part behind the ones that were in front of it, so that nothing is worked out twice for one picture. */
type Known = Map<PartId, { readonly fronts: readonly Figure[]; readonly islands: readonly Island[] | null; readonly splinters: readonly Island[] }>;

const splintersOf = (figure: Figure, all: readonly Island[], place: Place, ctx: RenderContext): readonly Island[] => {
  const [thin, wide] = [true, false].map((isThin) => all.filter((island) => isSplinter(island, statureOf(ctx)) === isThin)) as [Island[], Island[]];
  return isSpike(figure, wide, place, ctx) ? all : thin;
};

const islandsWithout = (figure: Figure, { fronts, parent }: Place, known: Known, ctx: RenderContext): readonly Island[] | null => {
  const before = known.get(figure.part);
  if (before?.fronts.length === fronts.length && before.fronts.every((front, i) => front === fronts[i])) return before.islands;
  const all = figure.part === 'head' ? null : islandsOf(figure, fronts, ctx);
  const splinters = all === null ? [] : splintersOf(figure, all, { fronts, parent }, ctx);
  const wide = all?.filter((island) => !splinters.includes(island)) ?? null;
  const islands = wide !== null && isTip(figure.part) && isSmall(wide, statureOf(ctx), 'tip') ? closelyLeft(figure, fronts, ctx) ?? wide : wide;
  known.set(figure.part, { fronts: [...fronts], islands, splinters });
  return islands;
};

/**
 * From the nearest part to the farthest, because one of which nothing is drawn hides nothing either: the gap round a hand that
 * nobody sees would be a hole in the trunk behind it. Where parts lie over each other in a ring, one of them comes before what is
 * in front of it, and it is looked at again if nothing is drawn of that.
 */
const remainsOf = ({ figures, isOver }: Stack, known: Known, ctx: RenderContext): Remains => {
  const left = new Map<PartId, readonly Island[]>();
  for (const figure of figures.toReversed()) {
    const fronts = figures.filter(({ part }) => left.get(part)?.length !== 0 && isOver(part, figure.part));
    const islands = islandsWithout(figure, { fronts, parent: figures.find(({ part }) => part === figure.parent) }, known, ctx);
    if (islands !== null) left.set(figure.part, islands);
  }
  const isHiding = (gone: Figure, place: number): boolean =>
    left.get(gone.part)?.length === 0 && figures.slice(place + 1).some(({ part }) => left.get(part) !== undefined && isOver(gone.part, part));
  const gone = figures.filter(isHiding);
  if (gone.length === 0) return left;
  const rest = remainsOf({ figures: figures.filter((figure) => !gone.includes(figure)), isOver }, known, ctx);
  return new Map([...rest, ...gone.map(({ part }) => [part, []] as const)]);
};

/** The same without scraps. Where all that is left of a part is one, it is as if the part were not there. */
const readableRemainsOf = ({ figures, isOver }: Stack, ctx: RenderContext, known: Known): Remains => {
  const left = remainsOf({ figures, isOver }, known, ctx);
  if (![...left.values()].flat().some((island) => isSmall([island], statureOf(ctx)))) return left;
  const drawn = withoutScraps(piecesOf(figures, left), statureOf(ctx));
  const readable = new Map([...left].map(([part, islands]) => [part, islands.filter((island) => drawn.has(island))]));
  const gone = [...readable].filter(([part, islands]) => islands.length === 0 && left.get(part)?.length !== 0).map(([part]) => part);
  if (gone.length === 0) return readable;
  const rest = readableRemainsOf({ figures: figures.filter(({ part }) => !gone.includes(part)), isOver }, ctx, known);
  return new Map([...rest, ...gone.map((part) => [part, []] as const)]);
};

/** A part that covers only where it is drawn. Parts that meet in a joint are one there, so for those it covers nothing. */
const whereDrawn = (front: Figure, behind: Figure, islands: readonly Island[]): Figure[] => {
  if (front.parent === behind.part || behind.parent === front.part) return [];
  const covers = islands.map(({ shore }) => coverOf(shapeAround(shore, NARROWEST * front.gap), front.gap));
  return [{ ...front, covers: () => covers }];
};

/** What is left out of each part that is drawn elsewhere. */
const scrapsOf = ({ part }: Figure, left: Remains, known: Known): readonly Island[] => {
  const { islands, splinters } = known.get(part) ?? { islands: null, splinters: [] };
  return [...splinters, ...(islands ?? []).filter((island) => left.get(part)?.includes(island) === false)];
};

/** The remains with what lies behind the scraps of parts that are drawn elsewhere. An elbow is one of both its bones, so none of the scraps hides anything. */
const withoutHoles = ({ figures, isOver }: Stack, left: Remains, known: Known, ctx: RenderContext): Remains => {
  const drawn = figures.filter(({ part }) => left.get(part)?.length !== 0);
  const scrappy = new Map(drawn.map((figure) => [figure, scrapsOf(figure, left, known)] as const).filter(([, scraps]) => scraps.length > 0));
  const all = new Map(left);
  for (const [front, scraps] of scrappy) for (const behind of drawn.filter(({ part }) => isOver(front.part, part))) {
    const own = all.get(behind.part);
    if (own === undefined) continue;
    const fronts = drawn.filter(({ part }) => isOver(part, behind.part))
      .flatMap((other) => (scrappy.has(other) ? whereDrawn(other, behind, left.get(other.part) ?? []) : [other]));
    all.set(behind.part, [...own, ...goingOn(comesForward(behind, { grounds: scraps.map((scrap) => groundOf(scrap, behind)), fronts }, ctx), own)]);
  }
  return all;
};

/**
 * The paths of the parts of a filled body that have a gap, because another part lies over them. The head stays whole. A part that nothing hides keeps its own smooth path.
 */
export const interruptedPaths = ({ parts, isOver }: Pile, ctx: RenderContext): ReadonlyMap<PartId, string> => {
  const all: Stack = { figures: figuresOf(parts, ctx), isOver };
  const stack = withoutLostArches(all);
  const known: Known = new Map();
  const remains = withRims(stack, withoutHoles(stack, readableRemainsOf(stack, ctx, known), known, ctx), ctx);
  const changed = stack.figures.filter((figure, i) => figure !== all.figures[i] && !remains.has(figure.part));
  return new Map([...remains, ...changed.map(({ part, outlines }) => [part, wholeIslands(outlines)] as const)].map(([part, islands]) => [part, pathOf(islands.flatMap(({ outlines }) => outlines))]));
};
