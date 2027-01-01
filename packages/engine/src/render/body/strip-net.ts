/** How a strip of skin lies in the picture, as a net of points, and how large a patch is there. */
import { dist, type Vec2 } from '../../core/vec2.js';
import { add3, scale3, type Vec3 } from '../../core/vec3.js';
import { areaOf, type Band, bandOn, inside } from './muscle-regions.js';
import type { Rung, Strip } from './muscle-strips.js';
import { type IsSeen, type Net, seenRings } from './patch-net.js';
import { isSeenFromItsEnd, type Look, shownArc, skinDepth } from './shown-arc.js';
import { onRing } from './skin-rings.js';

/** Taken off a computed number before it is rounded up. */
const LAST_BITS = 1e-9;

/** Points across a patch are this many steps apart. */
const ACROSS = 8;

/** So many of its rows are narrower than what counts as the width of a patch: those at its two ends. */
const WIDE = 0.6;

/** Everything a strip is laid into the picture with. */
export interface Sight extends Look {
  /** In statures: between a patch and the edge of the body. */
  readonly margin: number;
  readonly isSeen: IsSeen;
  /** From where to where across its width the muscle is drawn. */
  readonly across: Band;
}

type Row = readonly Vec3[];

/** Across a patch the net is straight, so that stripes are, and as deep as the skin. Round the end of a limb it goes with the ring. */
const rowOn = (rung: Rung, sight: Sight): Row | null => {
  const ring = inside(rung.ring, sight.margin);
  const arc = shownArc({ ...rung, ring }, sight);
  if (arc === null) return null;
  const { inPicture, across } = sight;
  const depthAt = skinDepth(rung.ring, sight);
  const [from, to] = arc;
  const [[left, top], [right, bottom]] = [inPicture(onRing(ring, from)), inPicture(onRing(ring, to))];
  const isRound = isSeenFromItsEnd(ring, sight);
  return Array.from({ length: ACROSS + 1 }, (_, j): Vec3 => {
    const share = across[0] + ((across[1] - across[0]) * j) / ACROSS;
    if (isRound) return inPicture(onRing(ring, from + (to - from) * share));
    const [x, y] = [left + (right - left) * share, top + (bottom - top) * share];
    return [x, y, depthAt([x, y])];
  });
};

/** How much the rows before and after a place count for it. */
const WEIGHTS = [1, 2, 3, 2, 1] as const;

/** The row at a share of the way. Where the rings change their kind it is the mean of the rows round it, and at the two ends of the muscle itself. */
const rowAt = ({ rungAt, evenOver }: Strip, share: number, sight: Sight): Row | null => {
  const own = rowOn(rungAt(share), sight);
  const step = Math.min(evenOver / 2, share, 1 - share) / 2;
  if (own === null || step <= LAST_BITS) return own;
  const rows = WEIGHTS.flatMap((weight, k) => {
    const row = k === 2 ? own : rowOn(rungAt(share + (k - 2) * step), sight);
    return row === null ? [] : [{ row, weight }];
  });
  const total = rows.reduce((sum, { weight }) => sum + weight, 0);
  return own.map((_, j) => rows.reduce<Vec3>((sum, { row, weight }) => add3(sum, scale3(row[j] as Vec3, weight / total)), [0, 0, 0]));
};

/** How wide the first rows of a muscle still are where it comes round the edge of the body: cut off straight it would look torn. */
const COMING_ROUND = [0.35, 0.7, 0.9] as const;

const narrowed = (row: Row, share: number): Row => {
  const [from, to] = [row[0] as Vec3, row.at(-1) as Vec3];
  const middle = scale3(add3(from, to), 1 / 2);
  return row.map((point) => add3(scale3(point, share), scale3(middle, 1 - share)));
};

/** Round where it begins or ends because the rest of the muscle is on the far side of the body. */
export const roundedAtGaps = (net: readonly (Row | null)[]): Net =>
  net.map((row, i) => {
    const gap = COMING_ROUND.findIndex((_, n) => net[i - n - 1] === null || net[i + n + 1] === null);
    return row === null || gap === -1 ? row : narrowed(row, COMING_ROUND[gap] ?? 1);
  });

const netOf = (strip: Strip, [first, last]: Band, rows: number, sight: Sight): Net =>
  roundedAtGaps(Array.from({ length: rows + 1 }, (_, i) => rowAt(strip, first + ((last - first) * i) / rows, sight)));

/** What of a muscle lies on one part of the body, and how it is looked at there. */
export interface Stretch {
  readonly strip: Strip;
  readonly sight: Sight;
}

/** The skin of a muscle on one part of the body. */
export interface Skin {
  readonly net: Net;
  readonly isSeen: IsSeen;
}

/** A band of a muscle on every part that carries something of it. */
export const skinsOf = (stretches: readonly Stretch[], band: Band, rows: number): Skin[] =>
  stretches.flatMap(({ strip, sight }) => bandOn(strip, band).map((part): Skin => {
    const share = (part[1] - part[0]) / (band[1] - band[0]);
    return { net: netOf(strip, part, Math.max(Math.ceil(rows * share - LAST_BITS), 1), sight), isSeen: sight.isSeen };
  }));

/** The lines round what is seen of it, and not hidden by something else. */
export const ringsOf = (skins: readonly Skin[], isHidden?: (point: Vec3) => boolean): Vec2[][] =>
  skins.flatMap(({ net, isSeen }) => seenRings(net, isHidden === undefined ? isSeen : (point): boolean => !isHidden(point) && isSeen(point)));

/** The size of the whole patch of a net, if nothing lies over it. */
const sizeOfNet = (net: Net): number => net.slice(1).reduce((sum, row, i) => {
  const before = net[i];
  const corners = before === undefined || before === null || row === null ? [] : [before[0], before.at(-1), row.at(-1), row[0]];
  return sum + areaOf(corners.flatMap((corner): Vec2[] => (corner === undefined ? [] : [[corner[0], corner[1]]])));
}, 0);

export const wholeOf = (skins: readonly Skin[]): number => skins.reduce((sum, { net }) => sum + sizeOfNet(net), 0);

/** How wide a muscle looks in its middle, if nothing lies over it. */
export const breadthOf = (skins: readonly Skin[]): number => {
  const widths = skins.flatMap(({ net }) => [...net]).flatMap((row) => {
    const [from, to] = [row?.[0], row?.at(-1)];
    return from === undefined || to === undefined ? [] : [dist([from[0], from[1]], [to[0], to[1]])];
  }).sort((a, b) => a - b);
  return widths[Math.floor(widths.length * WIDE)] ?? 0;
};

export const roundOf = (ring: readonly Vec2[]): number =>
  ring.reduce((sum, [x, y], i) => {
    const [nextX, nextY] = ring[(i + 1) % ring.length] as Vec2;
    return sum + Math.sqrt((nextX - x) ** 2 + (nextY - y) ** 2);
  }, 0);

/** About how wide and how long a patch is: a strip of that size has the same area and the same way round it. */
export const sizeOf = (ring: readonly Vec2[]): { readonly area: number; readonly width: number } => {
  const [area, half] = [areaOf(ring), roundOf(ring) / 2];
  return { area, width: half === 0 ? 0 : (2 * area) / (half + Math.sqrt(Math.max(half * half - 4 * area, 0))) };
};
