/**
 * The stripes of a muscle that is stretched. Other parts and the muscles that are laid over it may take up most of them, and
 * what is left then has to read as stripes still: enough of them, each of them most of a whole one. Crumbs say nothing.
 */
import type { Vec2 } from '../../core/vec2.js';
import type { Vec3 } from '../../core/vec3.js';
import { inRings } from './cover.js';
import { areaOf, type Band, RUNGS, stripesOn } from './muscle-regions.js';
import type { Strip } from './muscle-strips.js';
import { seenRings } from './patch-net.js';
import { netOf, roundOf, type Sight } from './strip-net.js';

/** Rows of a stripe: its two edges and its middle. */
const STRIPE_ROWS = 2;

/** The shortest stripe, in its own widths. A shorter one is a dot. */
const LEAST_STRIPE = 1.6;

/** The least that is seen of a stripe, as a share of what would be seen of it if nothing lay over it. */
const LEAST_OF_ONE = 0.2;

/** A row of this many stripes with none missing between them is a pattern. */
const LEAST_STRIPES = 2;

/** The least that is seen of such a row, in whole stripes, and as a share of what the body alone would leave of the muscle. */
const LEAST_TOGETHER = 1.4;
const LEAST_OF_ALL = 0.3;

const sizeOf = (rings: readonly Vec2[][]): number => rings.reduce((sum, ring) => sum + areaOf(ring), 0);

interface Look {
  readonly stripe: number;
  /** Picture units for one stature. */
  readonly unit: number;
  /** The rings of everything that is laid over the muscle, and the gap round it. */
  readonly over: readonly Vec2[][];
  readonly gap: number;
}

/** What is left of one stripe, and its share of the whole one. */
interface Left {
  readonly band: Band;
  readonly rings: readonly Vec2[][];
  readonly share: number;
  /** The share that the body alone would leave. */
  readonly bare: number;
}

/** The rows of stripes with none missing between them. */
const rowsOf = (stripes: readonly Left[]): Left[][] => {
  const rows: Left[][] = [[]];
  for (const stripe of stripes) {
    if (stripe.rings.length === 0) rows.push([]);
    else rows.at(-1)?.push(stripe);
  }
  return rows;
};

const sharesOf = (stripes: readonly Left[], which: 'share' | 'bare'): number => stripes.reduce((sum, stripe) => sum + stripe[which], 0);

const isPattern = (row: readonly Left[], all: readonly Left[]): boolean =>
  row.length >= LEAST_STRIPES && sharesOf(row, 'share') >= Math.max(LEAST_TOGETHER, LEAST_OF_ALL * sharesOf(all, 'bare'));

/** What is drawn of a muscle, and the stretch of skin that it takes up. */
export interface Drawn {
  readonly rings: readonly Vec2[][];
  readonly ground: readonly Vec2[][];
}

const drawnOf = (rows: readonly Left[][], strip: Strip, sight: Sight): Drawn => ({
  rings: rows.flatMap((row) => row.flatMap(({ rings }) => rings)),
  ground: rows.flatMap((row) => {
    const [from, to] = [row[0]?.band[0] ?? 0, row.at(-1)?.band[1] ?? 1];
    return seenRings(netOf(strip, [from, to], RUNGS, sight), sight.isSeen);
  }),
});

/** The stripes that are seen of a muscle under those that are laid over it. Where it has none, it takes up no skin. */
export const stripesOf = (strip: Strip, sight: Sight, { stripe, unit, over, gap }: Look): Drawn => {
  const bands = stripesOn(strip, stripe);
  const thickness = (strip.length * unit) / (2 * bands.length + 1);
  const isSeen = (point: Vec3): boolean => sight.isSeen(point) && !inRings([point[0], point[1]], over, gap);
  const isLong = (ring: readonly Vec2[]): boolean =>
    roundOf(ring) / 2 >= (1 + LEAST_STRIPE) * thickness && areaOf(ring) >= 0.3 * LEAST_STRIPE * thickness ** 2;
  const stripes = bands.map((band): Left => {
    const net = netOf(strip, band, STRIPE_ROWS, sight);
    const bare = seenRings(net, sight.isSeen);
    if (!bare.some(isLong)) return { band, rings: [], share: 0, bare: 0 };
    const whole = sizeOf(seenRings(net, () => true));
    const rings = seenRings(net, isSeen).filter((ring) => areaOf(ring) >= LEAST_OF_ONE * whole);
    return { band, rings, share: sizeOf(rings) / whole, bare: sizeOf(bare) / whole };
  });
  return drawnOf(rowsOf(stripes).filter((row) => isPattern(row, stripes)), strip, sight);
};
