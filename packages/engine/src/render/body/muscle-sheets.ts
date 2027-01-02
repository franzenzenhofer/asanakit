/**
 * The muscles of a pose in space, as sheets on the skin: for the 3D figure, which has the strips a picture shows. What the
 * camera cannot see is hidden there by the body itself.
 */
import { MUSCLES } from '../../anatomy/muscles.js';
import type { Skeleton } from '../../core/types.js';
import { add3, type Vec3 } from '../../core/vec3.js';
import { muscleAndSide, type MuscleEntry } from '../../format/muscle-entry.js';
import type { MuscleWork } from '../context.js';
import type { Style } from '../styles.js';
import { bulgeOf } from './muscle-hiders.js';
import { acrossOf, type Band, bandOn, groundOf, inside, isOnPatch, stripesOn, stripsFor, usesOf } from './muscle-regions.js';
import type { Rung, Strip } from './muscle-strips.js';
import { type HeightAt, heightsOf, type Over } from './sheet-height.js';
import { apartOf, onItsSide } from './sides-apart.js';
import { onRing } from './skin-rings.js';

export interface MuscleSheet {
  /** The muscle with the side it is drawn on, or without one when both sides do the same. */
  readonly id: MuscleEntry;
  readonly colour: string;
  /**
   * Rows of points across the sheet, all of one length, from one end of it to the other. Seen from outside, with the head of
   * the bone up, a row runs to the right and the next one is above it.
   */
  readonly rows: readonly (readonly Vec3[])[];
}

/**
 * How far the lowest sheet lies above the skin, in statures: a body is made of flat faces, which lie this near to its true
 * round. Each further sheet lies a layer above the one before, because two in one surface would flicker. All layers of a pose
 * share one thickness: piled up higher, they would cover the line round the body.
 */
const LIFT = 0.0015;
const PILE = 0.0042;
const LAYER = 0.0005;

/** Points across a sheet, and rows along one that is as long as its strip. */
const ACROSS = 24;
const ALONG = 32;

/** How a sheet differs from the strip it lies on. */
interface Lay {
  readonly colour: string;
  /** How far inside the ring of the body table it lies. */
  readonly depth: number;
  /** How far it keeps from the middle of the body, if it does. */
  readonly apart: number | null;
  /** How much farther it reaches to both sides, and what share of the width it has there. */
  readonly wider: number;
  readonly across: Band;
  /** The way from the rings up to what bulges over them. */
  readonly up: HeightAt;
}

const rowOf = (rung: Rung, along: number, { depth, apart, wider, across, up }: Lay): Vec3[] => {
  const onSide = onItsSide(rung, apart);
  const { ring, middle, half, width } = onSide;
  const upAt = up(onSide, along);
  const part = across[1] - across[0];
  const lying = inside(ring, depth);
  const shares = Array.from({ length: ACROSS + 1 }, (_, i) => (2 * i) / ACROSS - 1);
  // What is wider has the same points and one more at both sides: with others its faces would cut through those of the patch on it.
  const beside = width === 0 ? 1 : 1 + (2 * wider) / width;
  return (wider === 0 ? shares : [-beside, ...shares, beside]).map((share) => add3(onRing(lying, middle + half * part * share), upAt(part * share)));
};

/** In shares of a strip: where another part of the body carries on, a sheet ends this much earlier, on its own skin. With a row on the next one it would have a ledge. */
const SHORT = 1e-6;

const endOf = (last: number): number => last - (last < 1 ? SHORT : 0);

const sheetOn = (strip: Strip, id: MuscleEntry, [first, last]: Band, lay: Lay): MuscleSheet => {
  const steps = Math.max(Math.ceil((last - first) * ALONG), 1);
  const way = endOf(last) - first;
  const rows = Array.from({ length: steps + 1 }, (_, i) => {
    const along = first + (way * i) / steps;
    return rowOf(strip.rungAt(along), along, lay);
  });
  // The spine runs up from the hips, an arm or a leg down from its root.
  const [start, end] = strip.span;
  const runsUp = strip.on === 'torso' ? end > start : end < start;
  return { id, colour: lay.colour, rows: runsUp ? rows : rows.reverse() };
};

/** Nothing lies over the rings, as on a limb. */
const nothing: Over = () => 0;

/**
 * Every muscle the pose works or stretches, in a style that shows muscles. Round each is a little of the ground, as on paper. `over` says
 * how far the trunk that is drawn lies over a place: there a sheet lies on it, as far up as a picture lets a muscle show through.
 */
export const muscleSheets = (skeleton: Skeleton, style: Style, work: MuscleWork, over: Over = nothing): MuscleSheet[] => {
  const { muscles, figure } = style;
  if (!muscles.show || figure.body === 'line') return [];
  const { scale } = skeleton;
  // The paper of an outlined body begins inside its line.
  const skin = figure.body === 'outline' ? figure.strokeWidth / 2 : 0;
  const uses = usesOf(work);
  const layerHeight = Math.min(LAYER, PILE / (2 * uses.length));
  return uses.flatMap((use, i) => stripsFor(use.id, skeleton).flatMap((strip) => {
    const { id, state } = use;
    const muscle = MUSCLES[muscleAndSide(id).muscle];
    const apart = apartOf(muscle, strip.on, muscles.gap * scale);
    const reach = bulgeOf(muscle)[strip.on === 'torso' ? 'fold' : 'flesh'] * scale;
    const up = heightsOf([strip.share[0], endOf(strip.share[1])], { on: strip.on, rungAt: (along) => onItsSide(strip.rungAt(along), apart), skin, over: (place, outward) => over(place, outward, reach) });
    const lay = { across: acrossOf(use), apart, up };
    const depth = (layer: number): number => skin - (LIFT + layerHeight * layer) * scale;
    const bands = state === 'engaged' ? [strip.share] : stripesOn(strip, muscles.stripe * scale).flatMap((band) => bandOn(strip, band));
    return [
      ...(isOnPatch(use) ? [] : [sheetOn(strip, id, strip.share, { ...lay, colour: groundOf(style), depth: depth(2 * i), wider: muscles.gap })]),
      ...bands.map((band) => sheetOn(strip, id, band, { ...lay, colour: muscles[state], depth: depth(2 * i + 1), wider: 0 })),
    ];
  }));
};
