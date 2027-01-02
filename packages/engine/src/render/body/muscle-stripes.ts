/**
 * The stripes of a muscle that is stretched. Other parts and the muscles that are laid over it may take up most of them, and
 * what is left then has to read as stripes still: enough of them, each of them most of a whole one. Crumbs say nothing.
 */
import type { Vec2 } from '../../core/vec2.js';
import type { Vec3 } from '../../core/vec3.js';
import { areNear, boxOf, inRings } from './cover.js';
import { areaOf, type Band, stripesOn } from './muscle-regions.js';
import type { Net } from './patch-net.js';
import { doCross, ringsOf, roundOf, sizeOf as measuresOf, type Skin, skinsOf, type Stretch, wholeOf } from './strip-net.js';

/** Rows of a stripe: its two edges and its middle. */
const STRIPE_ROWS = 2;

/** Rows of the ground round a row of stripes. Nothing of it is seen but its edge, so it is coarser than a patch. */
const GROUND_ROWS = 14;

/** So many times as long as it is thick a stripe should be. Across a narrow muscle the stripes are thinner for it, down to this share. */
const GOOD_STRIPE = 1.6;
export const THINNEST = 0.84;

/** The least thickness of the stripe in the middle, in line widths. Where the skin turns away from the camera a stripe is a hairline, and nobody reads it. */
const LEAST_THICK = 0.4;

/** Across a narrow muscle a stripe is short and not thin, so there this share of the width of the muscle is enough. */
const OF_BREADTH = 0.7;

/** So many times as thick the stripes may become there, tried one after the other. */
const THICKER = [1.5, 2, 3] as const;

/** Thicker stripes have to show so much of what the usual ones do. With less a clean row of stripes would become two blocks. */
const LEAST_KEPT = 0.7;

/** If they do not, the usual ones stay, unless a quarter of them are thinner than this, in line widths. */
const HAIRLINE = 0.25;

/** The least that is seen of a stripe, as a share of what would be seen of it if nothing lay over it. */
const LEAST_OF_ONE = 0.2;

/** A row of this many stripes with none missing between them is a pattern. */
const LEAST_STRIPES = 2;

/** The least that is seen of such a row, in whole stripes, and as a share of what the body alone would leave of the muscle. */
const LEAST_TOGETHER = 1.4;
const LEAST_OF_ALL = 0.3;

/** So many whole stripes in a row are read however long the muscle is: the spinal erectors show them above the latissimus. */
const ENOUGH_STRIPES = 2.5;

const sizeOf = (rings: readonly Vec2[][]): number => rings.reduce((sum, ring) => sum + areaOf(ring), 0);

interface Look {
  /** The shortest stripe, in its own widths. A shorter one is a dot. */
  readonly least: number;
  readonly stripe: number;
  /** How wide the muscle looks, in picture units. */
  readonly breadth: number;
  /** Picture units for one stature. */
  readonly unit: number;
  /** The ground round whatever is laid over the muscle. */
  readonly gap: number;
  /** The width of the line round the body. */
  readonly line: number;
}

/** A stripe as the body leaves it. */
interface Bare {
  readonly band: Band;
  readonly skins: readonly Skin[];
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
  row.length >= LEAST_STRIPES && sharesOf(row, 'share') >= Math.max(LEAST_TOGETHER, Math.min(LEAST_OF_ALL * sharesOf(all, 'bare'), ENOUGH_STRIPES));

/** What is drawn of a muscle, and the stretch of skin that it takes up. */
export interface Drawn {
  readonly rings: readonly Vec2[][];
  readonly ground: readonly Vec2[][];
}

/** The skin from one place on the strip to another, which is asked for again whenever something else lies over the muscle. */
const groundsOf = (stretches: readonly Stretch[]): ((from: number, to: number) => readonly Vec2[][]) => {
  const known = new Map<string, readonly Vec2[][]>();
  return (from, to) => {
    const key = `${from} ${to}`;
    const ground = known.get(key) ?? ringsOf(skinsOf(stretches, [from, to], GROUND_ROWS));
    known.set(key, ground);
    return ground;
  };
};

/** One muscle on one side: on one part of the body, or on two that are joined. */
export type Stretches = readonly [Stretch, ...Stretch[]];

/** Whether a stripe lies across the one before it, as in the hollow of a fold. */
const areCrossed = (before: readonly Skin[], skins: readonly Skin[]): boolean => {
  const rowsIn = (stripe: readonly Skin[]): Net[number][] => stripe.flatMap(({ net }) => [...net]);
  return rowsIn(before).some((one) => one !== null && rowsIn(skins).some((other) => other !== null && doCross(one, other)));
};

/** The stripes that the body leaves of a muscle. Of one that is a dot nothing is left. */
const bareOf = (stretches: Stretches, { stripe, unit, least }: Look): Bare[] => {
  const { strip } = stretches[0];
  const bands = stripesOn(strip, stripe);
  const thickness = (strip.length * unit) / (2 * bands.length + 1);
  const isLong = (ring: readonly Vec2[]): boolean =>
    roundOf(ring) / 2 >= (1 + least) * thickness && areaOf(ring) >= 0.3 * least * thickness ** 2;
  let before: readonly Skin[] = [];
  return bands.map((band): Bare => {
    const skins = skinsOf(stretches, band, STRIPE_ROWS);
    if (areCrossed(before, skins)) return { band, skins, box: boxOf([]), rings: [], whole: 1 };
    before = skins;
    const rings = ringsOf(skins);
    const box = boxOf(rings.flat());
    return rings.some(isLong) ? { band, skins, box, rings, whole: wholeOf(skins) } : { band, skins, box, rings: [], whole: 1 };
  });
};

/** How thick the stripe at a share of the way from the thinnest to the thickest one is. */
const thicknessAt = (share: number, stripes: readonly Bare[]): number => {
  const widths = stripes.flatMap(({ rings }) => rings.map((ring) => measuresOf(ring).width)).sort((a, b) => a - b);
  return widths[Math.floor(widths.length * share)] ?? 0;
};

const isThick = (stripes: readonly Bare[], { line, breadth }: Look): boolean => thicknessAt(1 / 2, stripes) >= Math.min(LEAST_THICK * line, OF_BREADTH * breadth);

const shownBy = (stripes: readonly Bare[]): number => stripes.reduce((sum, { rings }) => sum + sizeOf(rings), 0);

/** The first of the thicker stripes that are thick enough. */
const thickerOf = (stretches: Stretches, look: Look): Bare[] | undefined => {
  for (const times of THICKER) {
    const stripes = bareOf(stretches, { ...look, stripe: times * look.stripe });
    if (isThick(stripes, look)) return stripes;
  }
  return undefined;
};

/** Fewer and thicker stripes where the usual ones would be hairlines, and none where those would be too. */
const readableOf = (stretches: Stretches, look: Look): Bare[] => {
  const usual = bareOf(stretches, look);
  if (isThick(usual, look)) return usual;
  const areHairlines = thicknessAt(1 / 4, usual) < HAIRLINE * look.line;
  const thicker = thickerOf(stretches, look);
  if (thicker !== undefined && (areHairlines || shownBy(thicker) >= LEAST_KEPT * shownBy(usual))) return thicker;
  return areHairlines ? [] : usual;
};

const leftOf = ({ band, skins, rings: bare, whole }: Bare, isHidden: ((point: Vec3) => boolean) | null): Left => {
  if (bare.length === 0) return { band, rings: [], share: 0, bare: 0 };
  const rings = (isHidden === null ? bare : ringsOf(skins, isHidden)).filter((ring) => areaOf(ring) >= LEAST_OF_ONE * whole);
  return { band, rings, share: sizeOf(rings) / whole, bare: sizeOf(bare) / whole };
};

/** What is drawn of a muscle under the rings of those that are laid over it. */
export type DrawnUnder = (over: readonly (readonly Vec2[])[]) => Drawn;

/** The stripes that are seen of a stretched muscle, whatever lies over it. Where it has none, it takes up no skin. */
export const stripesOf = (stretches: Stretches, look: Look): DrawnUnder => {
  const stripe = Math.min(Math.max(look.breadth / look.unit / GOOD_STRIPE, THINNEST * look.stripe), look.stripe);
  const bare = readableOf(stretches, { ...look, stripe });
  const groundOf = groundsOf(stretches);
  return (over) => {
    const boxed = over.map((ring) => ({ ring, box: boxOf(ring) }));
    const stripes = bare.map((stripe): Left => {
      const near = boxed.filter(({ box }) => areNear(box, stripe.box, look.gap)).map(({ ring }) => ring);
      return leftOf(stripe, near.length === 0 ? null : (point): boolean => inRings([point[0], point[1]], near, look.gap));
    });
    const rows = rowsOf(stripes).filter((row) => isPattern(row, stripes));
    return {
      rings: rows.flatMap((row) => row.flatMap(({ rings }) => rings)),
      ground: rows.flatMap((row) => groundOf(row[0]?.band[0] ?? 0, row.at(-1)?.band[1] ?? 1)),
    };
  };
};
