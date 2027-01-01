/**
 * The stripes of a muscle that is stretched. Other parts and the muscles that are laid over it may take up most of them, and
 * what is left then has to read as stripes still: enough of them, each of them most of a whole one. Crumbs say nothing.
 */
import type { Vec2 } from '../../core/vec2.js';
import { areNear, boxOf, inRings } from './cover.js';
import { areaOf, type Band, RUNGS, stripesOn } from './muscle-regions.js';
import type { Strip } from './muscle-strips.js';
import { type IsSeen, type Net, seenRings } from './patch-net.js';
import { netOf, roundOf, type Sight, wholeOf } from './strip-net.js';

/** Rows of a stripe: its two edges and its middle. */
const STRIPE_ROWS = 2;

/** The shortest stripe, in its own widths. A shorter one is a dot. */
const LEAST_STRIPE = 1.2;

/** So many times as long as it is thick a stripe should be. Across a narrow muscle the stripes are thinner for it, down to this share. */
const GOOD_STRIPE = 1.6;
export const THINNEST = 0.84;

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
  /** How wide the muscle looks, in picture units. */
  readonly breadth: number;
  /** Picture units for one stature. */
  readonly unit: number;
  /** The ground round whatever is laid over the muscle. */
  readonly gap: number;
}

/** A stripe as the body leaves it. */
interface Bare {
  readonly band: Band;
  readonly net: Net;
  readonly box: ReturnType<typeof boxOf>;
  readonly rings: readonly Vec2[][];
  /** The size of the whole stripe. */
  readonly whole: number;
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

/** The skin from one place on the strip to another, which is asked for again whenever something else lies over the muscle. */
const groundsOf = (strip: Strip, sight: Sight): ((from: number, to: number) => readonly Vec2[][]) => {
  const known = new Map<string, readonly Vec2[][]>();
  return (from, to) => {
    const key = `${from} ${to}`;
    const ground = known.get(key) ?? seenRings(netOf(strip, [from, to], RUNGS, sight), sight.isSeen);
    known.set(key, ground);
    return ground;
  };
};

/** The stripes that the body leaves of a muscle. Of one that is a dot nothing is left. */
const bareOf = (strip: Strip, sight: Sight, { stripe, unit }: Look): Bare[] => {
  const bands = stripesOn(strip, stripe);
  const thickness = (strip.length * unit) / (2 * bands.length + 1);
  const isLong = (ring: readonly Vec2[]): boolean =>
    roundOf(ring) / 2 >= (1 + LEAST_STRIPE) * thickness && areaOf(ring) >= 0.3 * LEAST_STRIPE * thickness ** 2;
  return bands.map((band): Bare => {
    const net = netOf(strip, band, STRIPE_ROWS, sight);
    const rings = seenRings(net, sight.isSeen);
    const box = boxOf(rings.flat());
    return rings.some(isLong) ? { band, net, box, rings, whole: wholeOf(net) } : { band, net, box, rings: [], whole: 1 };
  });
};

const leftOf = ({ band, net, rings: bare, whole }: Bare, isSeen: IsSeen | null): Left => {
  if (bare.length === 0) return { band, rings: [], share: 0, bare: 0 };
  const rings = (isSeen === null ? bare : seenRings(net, isSeen)).filter((ring) => areaOf(ring) >= LEAST_OF_ONE * whole);
  return { band, rings, share: sizeOf(rings) / whole, bare: sizeOf(bare) / whole };
};

/** What is drawn of a muscle under the rings of those that are laid over it. */
export type DrawnUnder = (over: readonly (readonly Vec2[])[]) => Drawn;

/** The stripes that are seen of a stretched muscle, whatever lies over it. Where it has none, it takes up no skin. */
export const stripesOf = (strip: Strip, sight: Sight, look: Look): DrawnUnder => {
  const stripe = Math.min(Math.max(look.breadth / look.unit / GOOD_STRIPE, THINNEST * look.stripe), look.stripe);
  const bare = bareOf(strip, sight, { ...look, stripe });
  const groundOf = groundsOf(strip, sight);
  return (over) => {
    const boxed = over.map((ring) => ({ ring, box: boxOf(ring) }));
    const stripes = bare.map((stripe): Left => {
      const near = boxed.filter(({ box }) => areNear(box, stripe.box, look.gap)).map(({ ring }) => ring);
      return leftOf(stripe, near.length === 0 ? null : (point): boolean => sight.isSeen(point) && !inRings([point[0], point[1]], near, look.gap));
    });
    const rows = rowsOf(stripes).filter((row) => isPattern(row, stripes));
    return {
      rings: rows.flatMap((row) => row.flatMap(({ rings }) => rings)),
      ground: rows.flatMap((row) => groundOf(row[0]?.band[0] ?? 0, row.at(-1)?.band[1] ?? 1)),
    };
  };
};
