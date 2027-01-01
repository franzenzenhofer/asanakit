/**
 * What the camera sees of the muscles, as patches inside the outline of the body. Only the side of the body that faces the
 * camera has any: skin is not transparent.
 *
 * A muscle that works is a full patch. One that is stretched is drawn in stripes, so the two are told
 * apart without a colour. A muscle that does neither is not drawn, so what is there is what the teacher means.
 */
import { MUSCLES } from '../../anatomy/muscles.js';
import type { BoneId, Skeleton } from '../../core/types.js';
import type { Vec2 } from '../../core/vec2.js';
import { len3, scale3, type Vec3 } from '../../core/vec3.js';
import { muscleAndSide, notInOther, type MuscleEntry } from '../../format/muscle-entry.js';
import { viewUnprojector } from '../camera.js';
import type { MuscleWork, RenderContext } from '../context.js';
import { pictureProjector } from '../in-picture.js';
import { CLOSE, polyline } from '../path.js';
import type { Style } from '../styles.js';
import { el, type SvgNode } from '../svg.js';
import { facingPart, onRing, type Ring, type Rung, type Strip, stripsOf } from './muscle-strips.js';

type MuscleState = 'engaged' | 'stretched';

/** A part of a strip along the bone, in the measure of `Rung.along`. */
export interface Stretch {
  readonly from: number;
  readonly to: number;
}

const WHOLE: Stretch = { from: -Infinity, to: Infinity };

/** The ring inside the outline, so that paper is left between a patch and the line round the body. */
export const inside = ({ left, front, ...ring }: Ring, margin: number): Ring => {
  const shorter = (axis: Vec3): Vec3 => {
    const length = len3(axis);
    return scale3(axis, length > margin ? 1 - margin / length : 0);
  };
  return { ...ring, left: shorter(left), front: shorter(front) };
};

/**
 * In radians: angles that are nearer to each other are the same. The last bit of a sine differs between machines, and it must
 * not decide what is drawn.
 */
const SAME_ANGLE = 1e-9;

/** An angle as the one nearest to another: the ring has no beginning. Of the two that are half a turn away it is the greater one. */
const nearTo = (angle: number, other: number): number =>
  angle - 2 * Math.PI * Math.round((angle - other - SAME_ANGLE) / (2 * Math.PI));

/** The two ends of a rung, as far as they face the camera, or null. */
const endsOf = ({ ring, middle, half }: Rung, toCamera: Vec3): readonly [Vec3, Vec3] | null => {
  const seen = facingPart(ring, toCamera);
  if (seen.half === 0) return null;
  const at = nearTo(middle, seen.middle);
  const from = Math.max(at - half, seen.middle - seen.half);
  const to = Math.min(at + half, seen.middle + seen.half);
  // The last rung of a strip has no width, and often lies exactly on the edge of what the camera sees. Then it is in sight.
  return from - to > SAME_ANGLE ? null : [onRing(ring, from), onRing(ring, to)];
};

/** Everything a patch is laid down with. */
interface Sight {
  readonly toCamera: Vec3;
  readonly inPicture: (point: Vec3) => Vec2;
  /** Between a patch and the edge of the body. */
  readonly margin: number;
}

/** A part of the way along a strip, in shares of it. */
export type Band = readonly [from: number, to: number];

/** Taken off a computed number before it is rounded, so that its last bits do not decide which way it goes. */
const LAST_BITS = 1e-9;

/** Rungs of a strip, if it is drawn from one end to the other. With fewer its rounded ends have corners. */
const RUNGS = 24;

/** The outlines of a band: one for each run of rungs that is in sight. */
const outlinesOf = ({ rungAt }: Strip, [first, last]: Band, { toCamera, inPicture, margin }: Sight): Vec2[][] => {
  const steps = Math.max(Math.ceil((last - first) * RUNGS - LAST_BITS), 1);
  const runs: (readonly [Vec2, Vec2])[][] = [[]];
  for (let i = 0; i <= steps; i += 1) {
    const rung = rungAt(first + ((last - first) * i) / steps);
    const ends = endsOf({ ...rung, ring: inside(rung.ring, margin) }, toCamera);
    if (ends === null) runs.push([]);
    else runs.at(-1)?.push([inPicture(ends[0]), inPicture(ends[1])]);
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

/** The part of a strip that lies on a stretch of its bone, or null. */
const bandOn = ({ span: [start, end] }: Strip, { from, to }: Stretch): Band | null => {
  const shares = [from, to].map((along) => Math.min(Math.max((along - start) / (end - start), 0), 1)) as [number, number];
  const [first, last] = start < end ? shares : [shares[1], shares[0]];
  return first < last ? [first, last] : null;
};

const shared = ([a, b]: Band, [c, d]: Band): Band[] => (Math.max(a, c) < Math.min(b, d) ? [[Math.max(a, c), Math.min(b, d)]] : []);

/** What is between corners, in square units of the picture (https://en.wikipedia.org/wiki/Shoelace_formula). */
const areaOf = (corners: readonly Vec2[]): number =>
  Math.abs(corners.reduce((sum, [x, y], i) => {
    const [nextX, nextY] = corners[(i + 1) % corners.length] as Vec2;
    return sum + x * nextY - nextX * y;
  }, 0)) / 2;

/** The share of a muscle that has to be in sight. With less it is a sliver at the edge of the body, which says nothing. */
const LEAST_IN_SIGHT = 0.1;

const isInSight = (strip: Strip, sight: Sight, { proj }: RenderContext): boolean => {
  const seen = outlinesOf(strip, [0, 1], sight).reduce((sum, corners) => sum + areaOf(corners), 0);
  return seen >= LEAST_IN_SIGHT * strip.length * strip.rungAt(0.5).width * proj.s ** 2;
};

/** A band with its cut ends moved outward: what is laid down again reaches over the ground round it, so no cut shows. */
const reaching = ([from, to]: Band, by: number): Band => [Math.max(from - by, 0), Math.min(to + by, 1)];

const pathOf = (outlines: readonly Vec2[][]): string => outlines.map((corners) => polyline(corners) + CLOSE).join('');

/** A muscle as the pose uses it, on the sides that `id` names. */
interface Use {
  readonly id: MuscleEntry;
  readonly state: MuscleState;
}

/** What the skin looks like without a muscle. */
export const groundOf = ({ background, figure }: Style): string => (figure.body === 'solid' ? figure.stroke : background);

/** A patch, and under it the ground a little wider all round, so that two muscles side by side stay two. */
const patchOn = (strip: Strip, { id, state }: Use, stretch: Stretch, ctx: RenderContext): SvgNode[] => {
  const { style: { figure, muscles }, proj, skeleton } = ctx;
  const sight: Sight = {
    toCamera: viewUnprojector(skeleton.camera)([0, 0, 1]),
    inPicture: pictureProjector(ctx),
    margin: figure.strokeWidth / 2 + muscles.gap,
  };
  const band = bandOn(strip, stretch);
  if (band === null || !isInSight(strip, sight, ctx)) return [];
  const whole = reaching(band, (2 * muscles.gap) / strip.length);
  const bands = state === 'engaged' ? [whole] : stripesOn(strip, muscles.stripe * skeleton.scale).flatMap((stripe) => shared(stripe, whole));
  const ground = groundOf(ctx.style);
  return [
    el('path', { 'data-part': 'muscle-gap', d: pathOf(outlinesOf(strip, band, sight)), fill: ground, stroke: ground, 'stroke-width': 2 * muscles.gap * proj.s }),
    el('path', {
      'data-muscle': id,
      'data-muscle-state': state,
      d: pathOf(bands.flatMap((part) => outlinesOf(strip, part, sight))),
      fill: muscles[state],
    }),
  ];
};

/** What the pose says about its muscles. On a side where one is in both lists it works, so there it is drawn as one that does. */
export const usesOf = ({ engaged, stretched }: MuscleWork): Use[] => [
  ...notInOther(stretched, engaged).map((id): Use => ({ id, state: 'stretched' })),
  ...engaged.map((id): Use => ({ id, state: 'engaged' })),
];

/** Where a muscle lies, on the sides that the entry names. */
export const stripsFor = (id: MuscleEntry, skeleton: Skeleton): Strip[] => {
  const { muscle, side } = muscleAndSide(id);
  return stripsOf(MUSCLES[muscle], skeleton, side);
};

/** The patches on one part of the body, or on a stretch of it. None in a style without muscles. */
export const musclePatches = (on: BoneId | 'torso', ctx: RenderContext, stretch: Stretch = WHOLE): SvgNode[] =>
  !ctx.style.muscles.show ? [] : usesOf(ctx.work).flatMap((use) =>
    stripsFor(use.id, ctx.skeleton.source).filter((strip) => strip.on === on).flatMap((strip) => patchOn(strip, use, stretch, ctx)));
