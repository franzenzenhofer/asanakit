/**
 * The muscles on an outlined body. A patch is there only where the skin that carries it is seen: it ends beside the line of
 * whatever lies in front of it. What is left of a muscle has to be large enough to be read, or nothing of it is drawn.
 */
import { MUSCLES } from '../../anatomy/muscles.js';
import type { Vec2 } from '../../core/vec2.js';
import type { Vec3 } from '../../core/vec3.js';
import { viewUnprojector } from '../camera.js';
import type { RenderContext } from '../context.js';
import { CLOSE, polyline } from '../path.js';
import { el, type SvgNode } from '../svg.js';
import { arcInSight, areaOf, type Band, groundOf, inside, RUNGS, stripesOn, type Use, usesOf } from './muscle-regions.js';
import { onRing, type Strip, stripsOf } from './muscle-strips.js';
import { type BodyPart, passageThrough } from './part.js';
import { type IsSeen, type Net, seenRings } from './patch-net.js';
import { distanceFrom, jointOfPair } from './precedence.js';
import { depthProjector } from './round.js';
import { isInside, type Scene } from './visibility.js';

/** Points across a patch are this many steps apart. */
const ACROSS = 8;

/** Rows of a stripe: its two edges and its middle. */
const STRIPE_ROWS = 2;

/** In statures: how far the trunk may lie in front of its own skin. In the hollow of a fold its pieces bulge that much. */
const OWN_SKIN = 0.02;

/** In statures: how far the skin of a part that is joined to this one has to lie over a muscle to hide it. */
const JOINED_SKIN = 0.015;

/** The least that is left of a muscle, as a share of all of it. With less it is a sliver at the edge of something. */
const LEAST_SHARE = 0.12;

/** The smallest patch, in square line widths, and the least width of one in line widths. */
const LEAST_PATCH = 3;
const LEAST_WIDTH = 0.5;

/** The shortest stripe, in its own widths. A shorter one is a dot. */
const LEAST_STRIPE = 1.6;

/** One stripe is no pattern. */
const LEAST_STRIPES = 2;

/** Whether a part lies over a place on the skin of another one. */
type Hides = (point: Vec3) => boolean;

/** A part in front hides everything inside its line and the paper beside it. */
const hidesBeside = (part: BodyPart, margin: number): Hides => ([x, y]) => isInside(part, [x, y], margin);

const hidesBySkin = (part: BodyPart, by: number): Hides => ([x, y, depth]) => {
  const passage = passageThrough(part, x, y);
  return passage !== null && passage[0] - depth > by;
};

/** Everything that may hide the skin of a part. */
const hidersOf = (own: BodyPart, margin: number, { parts, precedence, unit }: Scene): Hides[] =>
  parts.flatMap((part): Hides[] => {
    if (part.id === own.id) return own.id === 'torso' ? [hidesBySkin(own, OWN_SKIN * unit)] : [];
    const joint = jointOfPair(own, part);
    const isInFront = precedence(part, own) > 0;
    const beside = hidesBeside(part, margin);
    if (joint === null) return isInFront ? [beside] : [];
    const bySkin = hidesBySkin(part, JOINED_SKIN * unit);
    return [(point): boolean => (distanceFrom(joint, point[0], point[1]) <= joint.reach ? bySkin(point) : isInFront && beside(point))];
  });

/** Everything a strip is laid into the picture with. */
interface Sight {
  readonly toCamera: Vec3;
  readonly inPicture: (point: Vec3) => Vec3;
  /** In statures: between a patch and the edge of the body. */
  readonly margin: number;
  readonly isSeen: IsSeen;
}

/** Across a patch the net is straight, so that stripes are, and as deep as the skin. */
const netOf = ({ rungAt }: Strip, [first, last]: Band, rows: number, { toCamera, inPicture, margin }: Sight): Net =>
  Array.from({ length: rows + 1 }, (_, i) => {
    const rung = rungAt(first + ((last - first) * i) / rows);
    const ring = inside(rung.ring, margin);
    const arc = arcInSight({ ...rung, ring }, toCamera);
    if (arc === null) return null;
    const [from, to] = arc;
    const [[left, top], [right, bottom]] = [inPicture(onRing(ring, from)), inPicture(onRing(ring, to))];
    return Array.from({ length: ACROSS + 1 }, (__, j): Vec3 => {
      const share = j / ACROSS;
      const depth = inPicture(onRing(ring, from + (to - from) * share))[2];
      return [left + (right - left) * share, top + (bottom - top) * share, depth];
    });
  });

const roundOf = (ring: readonly Vec2[]): number =>
  ring.reduce((sum, [x, y], i) => {
    const [nextX, nextY] = ring[(i + 1) % ring.length] as Vec2;
    return sum + Math.sqrt((nextX - x) ** 2 + (nextY - y) ** 2);
  }, 0);

/** About how wide and how long a patch is: a strip of that size has the same area and the same way round it. */
const sizeOf = (ring: readonly Vec2[]): { readonly area: number; readonly width: number } => {
  const [area, half] = [areaOf(ring), roundOf(ring) / 2];
  return { area, width: half === 0 ? 0 : (2 * area) / (half + Math.sqrt(Math.max(half * half - 4 * area, 0))) };
};

const isPatch = (ring: readonly Vec2[], line: number): boolean => {
  const { area, width } = sizeOf(ring);
  return area >= LEAST_PATCH * line * line && width >= LEAST_WIDTH * line;
};

const totalOf = (rings: readonly Vec2[][]): number => rings.reduce((sum, ring) => sum + areaOf(ring), 0);

const pathOf = (rings: readonly Vec2[][]): string => rings.map((corners) => polyline(corners) + CLOSE).join('');

/** What is seen of a muscle that works. */
const patchesOf = (strip: Strip, sight: Sight, { line }: Scene): Vec2[][] =>
  seenRings(netOf(strip, [0, 1], RUNGS, sight), sight.isSeen).filter((ring) => isPatch(ring, line));

/** The stripes that are seen of a muscle that is stretched. */
const stripesOf = (strip: Strip, sight: Sight, { stripe, unit }: { readonly stripe: number; readonly unit: number }): Vec2[][] => {
  const bands = stripesOn(strip, stripe);
  const thickness = (strip.length * unit) / (2 * bands.length + 1);
  const rings = bands.flatMap((band) => seenRings(netOf(strip, band, STRIPE_ROWS, sight), sight.isSeen));
  const long = rings.filter((ring) => roundOf(ring) / 2 >= (1 + LEAST_STRIPE) * thickness && areaOf(ring) >= 0.3 * LEAST_STRIPE * thickness ** 2);
  return long.length < LEAST_STRIPES ? [] : long;
};

interface Laid {
  readonly strip: Strip;
  readonly use: Use;
  readonly sight: Sight;
}

const patchOn = ({ strip, use: { id, state }, sight }: Laid, scene: Scene, { style, proj, skeleton }: RenderContext): SvgNode[] => {
  const { muscles } = style;
  const whole = patchesOf(strip, sight, scene);
  const all = strip.length * strip.rungAt(0.5).width * proj.s ** 2;
  if (totalOf(whole) < LEAST_SHARE * all) return [];
  const shown = state === 'engaged' ? whole : stripesOf(strip, sight, { stripe: muscles.stripe * skeleton.scale, unit: proj.s });
  if (shown.length === 0) return [];
  const ground = groundOf(style);
  return [
    el('path', { 'data-part': 'muscle-gap', d: pathOf(whole), fill: ground, stroke: ground, 'stroke-width': 2 * muscles.gap * proj.s }),
    el('path', { 'data-muscle': id, 'data-muscle-state': state, d: pathOf(shown), fill: muscles[state] }),
  ];
};

/** What goes down on a part of the body. */
export interface OnPart {
  readonly part: BodyPart;
  readonly node: SvgNode;
}

/** The muscles of the pose that are seen, each on its part. Under each is the ground a little wider all round, so two side by side stay two. */
export const visibleMuscles = (scene: Scene, ctx: RenderContext): OnPart[] => {
  const { style: { figure, muscles }, skeleton, proj } = ctx;
  if (!muscles.show) return [];
  const margin = figure.strokeWidth / 2 + muscles.gap;
  const base = { toCamera: viewUnprojector(skeleton.camera)([0, 0, 1]), inPicture: depthProjector(ctx), margin };
  const sights = new Map(scene.parts.map((part) => {
    const hiders = hidersOf(part, margin * proj.s, scene);
    return [part.id, { ...base, isSeen: (point: Vec3): boolean => !hiders.some((hides) => hides(point)) }] as const;
  }));
  return usesOf(ctx.work).flatMap((use) => stripsOf(MUSCLES[use.id], skeleton.source).flatMap((strip): OnPart[] => {
    const [part, sight] = [scene.parts.find(({ id }) => id === strip.on), sights.get(strip.on)];
    if (part === undefined || sight === undefined) return [];
    return patchOn({ strip, use, sight }, scene, ctx).map((node) => ({ part, node }));
  }));
};
