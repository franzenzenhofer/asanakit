/**
 * What the camera sees of the muscles, as patches inside the outline of the body. Only the side of the body that faces the
 * camera has any: skin is not transparent.
 *
 * A muscle that works is a full patch. One that is stretched is drawn in stripes, so the two are told
 * apart without a colour. A muscle that does neither is not drawn, so what is there is what the teacher means.
 */
import { MUSCLES } from '../../anatomy/muscles.js';
import type { BoneId, Skeleton } from '../../core/types.js';
import { lerp, type Vec2 } from '../../core/vec2.js';
import { len3, scale3, type Vec3 } from '../../core/vec3.js';
import { inBothLists, muscleAndSide, notInOther, type MuscleEntry } from '../../format/muscle-entry.js';
import { viewUnprojector } from '../camera.js';
import type { MuscleWork, RenderContext } from '../context.js';
import { CLOSE, polyline } from '../path.js';
import type { Style } from '../styles.js';
import { el, type SvgNode } from '../svg.js';
import { type Rung, type Strip, stripsOf } from './muscle-strips.js';
import { depthProjector } from './round.js';
import { type Look, shownArc } from './shown-arc.js';
import { onRing, type Ring } from './skin-rings.js';

type MuscleState = 'engaged' | 'stretched';

/** The ring inside the outline, so that paper is left between a patch and the line round the body. */
export const inside = ({ left, front, ...ring }: Ring, margin: number): Ring => {
  const shorter = (axis: Vec3): Vec3 => {
    const length = len3(axis);
    return scale3(axis, length > margin ? 1 - margin / length : 0);
  };
  return { ...ring, left: shorter(left), front: shorter(front) };
};

/** The two ends of what is shown of a rung. */
const endsOf = (rung: Rung, look: Look): readonly [Vec3, Vec3] | null => {
  const arc = shownArc(rung, look);
  return arc === null ? null : [onRing(rung.ring, arc[0]), onRing(rung.ring, arc[1])];
};

/** Everything a patch is laid down with. */
interface Sight extends Look {
  /** Between a patch and the edge of the body. */
  readonly margin: number;
  readonly across: Band;
}

/** A part of the way along a strip, in shares of it. */
export type Band = readonly [from: number, to: number];

const WHOLE: Band = [0, 1];

/** Taken off a computed number before it is rounded, so that its last bits do not decide which way it goes. */
const LAST_BITS = 1e-9;

/** Rungs of a strip, if it is drawn from one end to the other. With fewer its rounded ends have corners. */
export const RUNGS = 24;

const flat = ([x, y]: Vec3): Vec2 => [x, y];

/** The outlines of a band: one for each run of rungs that is in sight. */
const outlinesOf = ({ rungAt }: Strip, [first, last]: Band, sight: Sight): Vec2[][] => {
  const steps = Math.max(Math.ceil((last - first) * RUNGS - LAST_BITS), 1);
  const runs: (readonly [Vec2, Vec2])[][] = [[]];
  for (let i = 0; i <= steps; i += 1) {
    const rung = rungAt(first + ((last - first) * i) / steps);
    const ends = endsOf({ ...rung, ring: inside(rung.ring, sight.margin) }, sight);
    if (ends === null) runs.push([]);
    else {
      const [left, right] = [flat(sight.inPicture(ends[0])), flat(sight.inPicture(ends[1]))];
      runs.at(-1)?.push([lerp(left, right, sight.across[0]), lerp(left, right, sight.across[1])]);
    }
  }
  return runs
    .filter((run) => run.length > 1)
    .map((run) => [...run.map(([left]) => left), ...run.map(([, right]) => right).reverse()]);
};

/** The bands of a stretched muscle, with as much paper between them as they are wide, and paper at both ends. */
export const stripesOn = ({ length }: Strip, stripe: number): Band[] => {
  const count = Math.max(Math.round((length / stripe - 1) / 2 - LAST_BITS), 2);
  const share = 1 / (2 * count + 1);
  return Array.from({ length: count }, (_, i): Band => [(2 * i + 1) * share, (2 * i + 2) * share]);
};

/** What is between corners, in square units of the picture (https://en.wikipedia.org/wiki/Shoelace_formula). */
export const areaOf = (corners: readonly Vec2[]): number =>
  Math.abs(corners.reduce((sum, [x, y], i) => {
    const [nextX, nextY] = corners[(i + 1) % corners.length] as Vec2;
    return sum + x * nextY - nextX * y;
  }, 0)) / 2;

/** The share of its length over which a muscle has to be in sight, at this width in statures. With less it says nothing. */
const LEAST_IN_SIGHT = 0.3;
const LEAST_LOOK = 0.01;

const isInSight = (strip: Strip, sight: Sight, { proj, skeleton }: RenderContext): boolean => {
  const seen = outlinesOf(strip, strip.share, sight).reduce((sum, corners) => sum + areaOf(corners), 0);
  return seen >= LEAST_IN_SIGHT * strip.length * (strip.share[1] - strip.share[0]) * LEAST_LOOK * skeleton.scale * proj.s ** 2;
};

const pathOf = (outlines: readonly Vec2[][]): string => outlines.map((corners) => polyline(corners) + CLOSE).join('');

/** A muscle as the pose uses it, on the sides that `id` names. */
export interface Use {
  readonly id: MuscleEntry;
  readonly state: MuscleState;
  /** Whether it does the other thing too. */
  readonly isBoth: boolean;
}

/** What the skin looks like without a muscle. */
export const groundOf = ({ background, figure }: Style): string => (figure.body === 'solid' ? figure.stroke : background);

/** A patch, and under it the ground a little wider all round, so that two muscles side by side stay two. */
const patchOn = (strip: Strip, use: Use, ctx: RenderContext): SvgNode[] => {
  const { id, state } = use;
  const { style: { figure, muscles }, proj, skeleton } = ctx;
  const sight: Sight = {
    toCamera: viewUnprojector(skeleton.camera)([0, 0, 1]),
    inPicture: depthProjector(ctx),
    margin: figure.strokeWidth / 2 + muscles.gap,
    unit: proj.s,
    scale: skeleton.scale,
    band: leastBandOf(use),
    across: acrossOf(use),
  };
  if (!isInSight(strip, sight, ctx)) return [];
  const bands = state === 'engaged' ? [WHOLE] : stripesOn(strip, muscles.stripe * skeleton.scale);
  const ground = groundOf(ctx.style);
  return [
    ...(isOnPatch(use) ? [] : [el('path', { 'data-part': 'muscle-gap', d: pathOf(outlinesOf(strip, strip.share, sight)), fill: ground, stroke: ground, 'stroke-width': 2 * muscles.gap * proj.s })]),
    el('path', {
      'data-muscle': id,
      'data-muscle-state': state,
      d: pathOf(bands.flatMap((band) => bandOn(strip, band)).flatMap((band) => outlinesOf(strip, band, sight))),
      fill: muscles[state],
    }),
  ];
};

const layerOf = ({ id }: Use): number => MUSCLES[muscleAndSide(id).muscle].layer;

/**
 * What the pose says about its muscles, in the order in which they go down: the nearer to the skin, the later. On a side where
 * one is in both lists it works while it is long, and there the stripes lie on the patch.
 */
export const usesOf = ({ engaged, stretched }: MuscleWork): Use[] => [
  ...notInOther(stretched, engaged).map((id): Use => ({ id, state: 'stretched', isBoth: false })),
  ...engaged.flatMap((id): Use[] => [
    ...notInOther([id], stretched).map((side): Use => ({ id: side, state: 'engaged', isBoth: false })),
    ...inBothLists([id], stretched).flatMap((side): Use[] => [{ id: side, state: 'engaged', isBoth: true }, { id: side, state: 'stretched', isBoth: true }]),
  ]),
].sort((a, b) => layerOf(a) - layerOf(b));

/** In statures: the least width of a muscle at the edge of the body. A patch is read when it is about as wide as the line beside it, stripes need more, and the two together most. */
const LEAST_BAND = { engaged: 0.0135, stretched: 0.02, both: 0.026 } as const;

export const leastBandOf = ({ state, isBoth }: Use): number => LEAST_BAND[isBoth ? 'both' : state];

/** The share of the width of a patch that the stripes on it take up, in its middle. */
const ON_PATCH: Band = [0.2, 0.8];

/** Whether these are the stripes on a patch. They cover nothing else, and the patch is the ground round them. */
export const isOnPatch = ({ state, isBoth }: Use): boolean => isBoth && state === 'stretched';

/** From where to where across the width of a muscle it is drawn. */
export const acrossOf = (use: Use): Band => (isOnPatch(use) ? ON_PATCH : WHOLE);

/** What of a band lies on the stretch of a muscle that a strip has, or nothing. */
export const bandOn = ({ share }: Strip, [first, last]: Band): Band[] => {
  const band: Band = [Math.max(first, share[0]), Math.min(last, share[1])];
  return band[1] - band[0] > LAST_BITS ? [band] : [];
};

/** Where a muscle lies, on the sides that the entry names. */
export const stripsFor = (id: MuscleEntry, skeleton: Skeleton): Strip[] => {
  const { muscle, side } = muscleAndSide(id);
  return stripsOf(MUSCLES[muscle], skeleton, side);
};

/** The patches on one part of the body. None in a style without muscles. */
export const musclePatches = (on: BoneId | 'torso', ctx: RenderContext): SvgNode[] =>
  !ctx.style.muscles.show ? [] : usesOf(ctx.work).flatMap((use) =>
    stripsFor(use.id, ctx.skeleton.source).filter((strip) => strip.on === on).flatMap((strip) => patchOn(strip, use, ctx)));
