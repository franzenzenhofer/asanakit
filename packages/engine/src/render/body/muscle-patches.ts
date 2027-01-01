/**
 * The muscles on an outlined body. A patch is there only where the skin that carries it is seen: it ends beside the line of
 * whatever lies in front of it. What is left of a muscle has to be large enough to be read, or nothing of it is drawn.
 */
import { MUSCLES } from '../../anatomy/muscles.js';
import type { Vec2 } from '../../core/vec2.js';
import type { Vec3 } from '../../core/vec3.js';
import { muscleAndSide } from '../../format/muscle-entry.js';
import { viewUnprojector } from '../camera.js';
import type { RenderContext } from '../context.js';
import { CLOSE, polyline } from '../path.js';
import { el, type SvgNode } from '../svg.js';
import { areNear, boxOf, inRings } from './cover.js';
import { areaOf, groundOf, RUNGS, stripsFor, type Use, usesOf } from './muscle-regions.js';
import { type Drawn, type DrawnUnder, stripesOf } from './muscle-stripes.js';
import type { Strip } from './muscle-strips.js';
import { type BodyPart, type PartId, passageThrough } from './part.js';
import { seenRings } from './patch-net.js';
import { distanceFrom, jointOfPair } from './precedence.js';
import { depthProjector } from './round.js';
import { breadthOf, netOf, type Sight, sizeOf, wholeOf } from './strip-net.js';
import { isInside, type Scene } from './visibility.js';

/** In statures: how far the trunk may lie in front of its own skin. In the hollow of a fold its pieces bulge that much. */
const OWN_SKIN = 0.04;

/** In statures: how far the skin of a part that is joined to this one has to lie over a muscle to hide it. */
const JOINED_SKIN = 0.015;

/** The same where the two are no longer one body, and for a muscle that lies deep in the joint. */
const BARE_SKIN = 0.003;

/** The least that is left of a muscle, as a share of what would be seen of it with nothing in front. With less it is a sliver at the edge of something. */
const LEAST_SHARE = 0.2;

/** The smallest patch, in square line widths, and the least width of one in line widths. */
const LEAST_PATCH = 3;
const LEAST_WIDTH = 0.5;

/** What goes down on a part of the body. */
export interface OnPart {
  readonly part: BodyPart;
  readonly node: SvgNode;
}

/** Whether a part lies over a place on the skin of another one. */
type Hides = (point: Vec3) => boolean;

/** A part in front hides everything inside its line and the paper beside it. */
const hidesBeside = (part: BodyPart, margin: number): Hides => ([x, y]) => isInside(part, [x, y], margin);

const hidesBySkin = (part: BodyPart, by: number): Hides => ([x, y, depth]) => {
  const passage = passageThrough(part, x, y);
  return passage !== null && passage[0] - depth > by;
};

/** Everything that may hide the skin of a part. */
const hidersOf = (own: BodyPart, flesh: number, margin: number, { parts, precedence, unit }: Scene): Hides[] =>
  parts.flatMap((part): Hides[] => {
    if (part.id === own.id) return own.id === 'torso' ? [hidesBySkin(own, OWN_SKIN * unit)] : [];
    const joint = jointOfPair(own, part);
    const isInFront = precedence(part, own) > 0;
    const beside = hidesBeside(part, margin);
    if (joint === null) return isInFront ? [beside] : [];
    const bySkin = hidesBySkin(part, flesh * unit);
    // The trunk hardly overlaps its own limb beyond the joint, so which of the two is in front says little, and the skin decides there too.
    const beyond = part.id === 'torso' ? hidesBySkin(part, BARE_SKIN * unit) : (point: Vec3): boolean => isInFront && beside(point);
    return [(point): boolean => (distanceFrom(joint, point[0], point[1]) <= joint.reach ? bySkin(point) : beyond(point))];
  });

const isPatch = (ring: readonly Vec2[], line: number): boolean => {
  const { area, width } = sizeOf(ring);
  return area >= LEAST_PATCH * line * line && width >= LEAST_WIDTH * line;
};

const totalOf = (rings: readonly Vec2[][]): number => rings.reduce((sum, ring) => sum + areaOf(ring), 0);

const pathOf = (rings: readonly Vec2[][]): string => rings.map((corners) => polyline(corners) + CLOSE).join('');

/** One side of a muscle on one part of the body. */
interface Laid {
  readonly part: BodyPart;
  readonly use: Use;
  readonly drawnUnder: DrawnUnder;
}

const layOut = (strip: Strip, use: Use, part: BodyPart, { sight, scene, ctx }: { readonly sight: Sight; readonly scene: Scene; readonly ctx: RenderContext }): Laid[] => {
  const net = netOf(strip, [0, 1], RUNGS, sight);
  const whole = seenRings(net, sight.isSeen).filter((ring) => isPatch(ring, scene.line));
  if (totalOf(whole) < LEAST_SHARE * wholeOf(net)) return [];
  const { style: { muscles }, skeleton } = ctx;
  const look = { breadth: breadthOf(net), stripe: muscles.stripe * skeleton.scale, unit: ctx.proj.s, gap: muscles.gap * ctx.proj.s };
  return [{ part, use, drawnUnder: use.state === 'engaged' ? (): Drawn => ({ rings: whole, ground: whole }) : stripesOf(strip, sight, look) }];
};

/** The two sides of a muscle on one part of the body, in the place of the first of them. */
const inPairs = (laid: readonly Laid[]): Laid[][] => {
  const pairs = new Map<string, Laid[]>();
  for (const each of laid) {
    const key = [muscleAndSide(each.use.id).muscle, each.use.state, each.part.id].join();
    pairs.set(key, [...(pairs.get(key) ?? []), each]);
  }
  return [...pairs.values()];
};

/** So much more has to be seen of one side than of the other before it is taken for the nearer one. */
const NEARER = 1.001;

/** Whether two sides lie in the same place of the picture, as the two along a spine do at the edge of the body. */
const isOneBand = (grounds: readonly (readonly Vec2[][])[]): boolean => grounds.some((ground, i) => {
  const [corners, others] = [ground.flat(), grounds.filter((_, k) => k !== i).flat()];
  if (!areNear(boxOf(corners), boxOf(others.flat()), 0)) return false;
  return corners.filter((corner) => inRings(corner, others, 0)).length > corners.length / 3;
});

/** Which of two such sides is seen better, or -1 if they are alike. */
const nearerOf = (grounds: readonly (readonly Vec2[][])[]): number => {
  const sizes = grounds.map(totalOf);
  return sizes.findIndex((size, i) => sizes.every((other, k) => k === i || size > NEARER * other));
};

/**
 * The sides of a muscle that are drawn. The one that goes down last would cover the other and be whole itself, so each is judged
 * as if the other lay over it: on a body that is its own mirror image both are drawn or neither is.
 * Two that would be one band are drawn as one.
 */
const shownOf = (pair: readonly Laid[], over: readonly Vec2[][]): readonly Laid[] => {
  if (pair.length === 1) return pair;
  const alone = pair.map(({ drawnUnder }) => drawnUnder(over).ground);
  const nearer = isOneBand(alone) ? pair[nearerOf(alone)] : undefined;
  if (nearer !== undefined) return [nearer];
  return pair.filter(({ drawnUnder }, i) => drawnUnder([...over, ...alone.filter((_, k) => k !== i).flat()]).rings.length > 0);
};

/** From the last to the first, because a muscle is covered by what is drawn of those that go down after it, there or on a part that is joined to it. */
const drawnUnderLater = (laid: readonly Laid[]): (Laid & Drawn)[] => {
  const drawn: (Laid & Drawn)[] = [];
  const overOn = (part: BodyPart): Vec2[][] => drawn.filter((other) => other.part === part || jointOfPair(other.part, part) !== null).flatMap(({ ground }) => ground);
  for (const pair of inPairs(laid).reverse()) {
    const shown = pair[0] === undefined ? [] : shownOf(pair, overOn(pair[0].part));
    for (const each of [...shown].reverse()) drawn.push({ ...each, ...each.drawnUnder(overOn(each.part)) });
  }
  return drawn.filter(({ rings }) => rings.length > 0).reverse();
};

const patchOn = ({ part, use: { id, state }, rings, ground }: Laid & Drawn, { style, proj }: RenderContext): OnPart[] => {
  const colour = groundOf(style);
  const { muscles } = style;
  return [
    el('path', { 'data-part': 'muscle-gap', d: pathOf(ground), fill: colour, stroke: colour, 'stroke-width': 2 * muscles.gap * proj.s }),
    el('path', { 'data-muscle': id, 'data-muscle-state': state, d: pathOf(rings), fill: muscles[state] }),
  ].map((node) => ({ part, node }));
};

/** The muscles of the pose that are seen, each on its part. Under each is the ground a little wider all round, so two side by side stay two. */
export const visibleMuscles = (scene: Scene, ctx: RenderContext): OnPart[] => {
  const { style: { figure, muscles }, skeleton, proj } = ctx;
  if (!muscles.show) return [];
  const margin = figure.strokeWidth / 2 + muscles.gap;
  const base = { toCamera: viewUnprojector(skeleton.camera)([0, 0, 1]), inPicture: depthProjector(ctx), margin, unit: proj.s, scale: skeleton.scale };
  const sightsWith = (flesh: number): Map<PartId, Sight> => new Map(scene.parts.map((part) => {
    const hiders = hidersOf(part, flesh, margin * proj.s, scene);
    return [part.id, { ...base, isSeen: (point) => !hiders.some((hides) => hides(point)) }];
  }));
  const [near, deep] = [sightsWith(JOINED_SKIN), sightsWith(BARE_SKIN)];
  const laid = usesOf(ctx.work).flatMap((use) => stripsFor(use.id, skeleton.source).flatMap((strip): Laid[] => {
    const [part, sight] = [scene.parts.find(({ id }) => id === strip.on), (MUSCLES[muscleAndSide(use.id).muscle].isDeep ? deep : near).get(strip.on)];
    return part === undefined || sight === undefined ? [] : layOut(strip, use, part, { sight, scene, ctx });
  }));
  return drawnUnderLater(laid).flatMap((each) => patchOn(each, ctx));
};
