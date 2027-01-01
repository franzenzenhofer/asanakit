/**
 * The muscles of a pose in space, as sheets on the skin: for the 3D figure, which has the strips a picture shows. What the
 * camera cannot see is hidden there by the body itself.
 */
import type { Skeleton } from '../../core/types.js';
import type { Vec3 } from '../../core/vec3.js';
import type { MuscleEntry } from '../../format/muscle-entry.js';
import type { MuscleWork } from '../context.js';
import type { Style } from '../styles.js';
import { type Band, groundOf, inside, stripesOn, stripsFor, usesOf } from './muscle-regions.js';
import { onRing, type Rung, type Strip } from './muscle-strips.js';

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
  /** How much farther it reaches to both sides. */
  readonly wider: number;
}

const rowOf = ({ ring, middle, half, width }: Rung, { depth, wider }: Lay): Vec3[] => {
  const extent = width === 0 ? 0 : half * (1 + (2 * wider) / width);
  const lying = inside(ring, depth);
  return Array.from({ length: ACROSS + 1 }, (_, i) => onRing(lying, middle + extent * ((2 * i) / ACROSS - 1)));
};

const sheetOn = (strip: Strip, id: MuscleEntry, [first, last]: Band, lay: Lay): MuscleSheet => {
  const steps = Math.max(Math.ceil((last - first) * ALONG), 1);
  const rows = Array.from({ length: steps + 1 }, (_, i) => rowOf(strip.rungAt(first + ((last - first) * i) / steps), lay));
  // The spine runs up from the hips, an arm or a leg down from its root.
  const [start, end] = strip.span;
  const runsUp = strip.on === 'torso' ? end > start : end < start;
  return { id, colour: lay.colour, rows: runsUp ? rows : rows.reverse() };
};

/** Every muscle the pose works or stretches, in a style that shows muscles. Round each is a little of the ground, as on paper. */
export const muscleSheets = (skeleton: Skeleton, style: Style, work: MuscleWork): MuscleSheet[] => {
  const { muscles, figure } = style;
  if (!muscles.show || figure.body === 'line') return [];
  const { scale } = skeleton;
  // The paper of an outlined body begins inside its line.
  const skin = figure.body === 'outline' ? figure.strokeWidth / 2 : 0;
  const uses = usesOf(work);
  const layerHeight = Math.min(LAYER, PILE / (2 * uses.length));
  return uses.flatMap(({ id, state }, i) => stripsFor(id, skeleton).flatMap((strip) => {
    const depth = (layer: number): number => skin - (LIFT + layerHeight * layer) * scale;
    const bands = state === 'engaged' ? [[0, 1] as const] : stripesOn(strip, muscles.stripe * scale);
    return [
      sheetOn(strip, id, [0, 1], { colour: groundOf(style), depth: depth(2 * i), wider: muscles.gap }),
      ...bands.map((band) => sheetOn(strip, id, band, { colour: muscles[state], depth: depth(2 * i + 1), wider: 0 })),
    ];
  }));
};
