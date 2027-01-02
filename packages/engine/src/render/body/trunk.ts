/**
 * The trunk with a shape, for the style that fills it: from the hips to the base of the head, with the shoulders and
 * the hip joints. It is one body in space, and the picture is what the camera sees of it. No camera is special.
 *
 * The body is made of convex pieces (`core/body-pieces.ts`): what lies between two neighbouring cross sections of the
 * spine, and the girdles, which reach out to the balls of the shoulders and hips where the arms and legs begin. The pieces
 * overlap and are the parts of one path, so filled they are one shape, in the deepest fold too.
 */
import { girdles, rootBall, trunkParts, type TrunkPart, trunkSections } from '../../core/body-pieces.js';
import { STATIONS_PER_BONE } from '../../core/spine-curve.js';
import type { BoneId } from '../../core/types.js';
import type { RenderContext } from '../context.js';
import { el, group, type SvgNode } from '../svg.js';
import { ovalOf } from './ellipsoid.js';
import { halfwayOvals } from './finer.js';
import { hullPath, type Oval } from './hull.js';
import { musclePatches } from './muscle-regions.js';

const curveOf = (ctx: RenderContext): Oval[] => trunkSections(ctx.skeleton.source).map((section) => ovalOf(section, ctx));

/** The ball in which an arm or a leg begins. */
const ballIn = (ctx: RenderContext) => (limb: BoneId): Oval => ovalOf(rootBall(ctx.skeleton.source, limb), ctx);

/** A piece from section to section as two that meet in the section between. The girdles have none. */
const inHalves = (part: TrunkPart<Oval>, middle: Oval | undefined): TrunkPart<Oval>[] => {
  const [from, to] = part.rounds;
  if (middle === undefined || from === undefined || to === undefined) return [part];
  return [{ ...part, rounds: [from, middle] }, { ...part, rounds: [middle, to] }];
};

/** The trunk behind other parts and in front of them. */
export interface TrunkBody {
  /** Each as the ovals that one band holds together. */
  readonly pieces: readonly TrunkPart<Oval>[];
  /**
   * The same in few pieces, one for each bone and the girdles: what it covers of something behind it. In the hollow of a
   * bend they reach a little farther out than the trunk does, by less than can be seen.
   */
  readonly cover: readonly (readonly Oval[])[];
}

/** Both thighs ask for it too, because of the arch between them. */
const knownBodies = new WeakMap<RenderContext, TrunkBody>();

export const trunkBody = (ctx: RenderContext): TrunkBody => {
  const known = knownBodies.get(ctx);
  if (known !== undefined) return known;
  const curve = curveOf(ctx);
  const bones = Array.from({ length: (curve.length - 1) / STATIONS_PER_BONE }, (_, i) => i * STATIONS_PER_BONE);
  const halfway = halfwayOvals(curve);
  const cover = [...bones.map((from) => [...curve.slice(from, from + STATIONS_PER_BONE + 1), ...halfway.slice(from, from + STATIONS_PER_BONE)]), ...girdles(curve, ballIn(ctx)).map(({ rounds }) => rounds)];
  const body = { pieces: trunkParts(curve, ballIn(ctx)).flatMap((part, i) => inHalves(part, halfway[i])), cover };
  knownBodies.set(ctx, body);
  return body;
};

/**
 * The filled trunk. It has the colour of the right side, like the spine of a line figure. One that is interrupted has the
 * path `withGaps` instead of its own.
 */
export const trunkShape = (ctx: RenderContext, withGaps?: string): SvgNode => {
  const whole = (): string => trunkBody(ctx).pieces.map(({ rounds }) => hullPath(rounds)).join('');
  return group({}, [el('path', { 'data-part': 'torso', d: withGaps ?? whole(), fill: ctx.style.figure.stroke }), ...musclePatches('torso', ctx)]);
};
