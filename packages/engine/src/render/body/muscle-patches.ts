/**
 * The muscles on an outlined body. A patch is there only where the skin that carries it is seen: it ends beside the line of
 * whatever lies in front of it. What is left of a muscle has to be large enough to be read, or nothing of it is drawn.
 */
import { MUSCLES } from '../../anatomy/muscles.js';
import type { Vec2 } from '../../core/vec2.js';
import { muscleAndSide } from '../../format/muscle-entry.js';
import { viewUnprojector } from '../camera.js';
import type { RenderContext } from '../context.js';
import { CLOSE, polyline } from '../path.js';
import { el, type SvgNode } from '../svg.js';
import { areNear, boxOf, inRings } from './cover.js';
import { hidesAtLine, seersIn } from './muscle-hiders.js';
import { acrossOf, areaOf, groundOf, isOnPatch, leastBandOf, RUNGS, stripsFor, type Use, usesOf } from './muscle-regions.js';
import { type Drawn, type DrawnUnder, type Stretches, stripesOf } from './muscle-stripes.js';
import { isOverTheMiddle, type Strip } from './muscle-strips.js';
import type { BodyPart } from './part.js';
import { jointOfPair } from './precedence.js';
import { depthProjector } from './round.js';
import type { PartLines } from './strand.js';
import { breadthOf, isOnlyAnEdge, ringsOf, type Skin, sizeOf, skinsOf, type Stretch, wholeOf } from './strip-net.js';
import type { Scene } from './visibility.js';

/** The least that is left of a muscle, as a share of what would be seen of it with nothing in front. With less it is a sliver at the edge of something. */
const LEAST_SHARE = 0.2;

/** A patch smaller than this, in square line widths, has to be a larger share of its muscle: what a limb in front leaves of it would be a scrap that stands alone. */
const LITTLE = { patch: 4, share: 0.35 } as const;

/** In gaps: how far each side of a muscle keeps from the middle of the body. A little more than half, so that neither side reaches into the gap round the other. */
const FROM_MIDDLE = 0.55;

/** The smallest patch, in square line widths, and the least width of one in line widths. */
const LEAST_PATCH = 3;
const LEAST_WIDTH = 0.5;

/** The same for what other muscles leave of one: it may be narrow, as the spinal erectors are between the two sides of the latissimus. */
const LEAST_LEFT = { patch: 1, width: 0.25 } as const;

/** The least that other muscles leave of one, as a share of what is seen of it without them. */
const LEAST_LEFT_SHARE = 0.15;

/** The least size of a piece that something has cut off from the rest of its muscle, as a share of the largest piece. A smaller one looks like a muscle of its own. */
const LEAST_PIECE = 0.35;

/** What goes down on a part of the body. */
export interface OnPart {
  readonly part: BodyPart;
  readonly node: SvgNode;
}

const isPatch = (ring: readonly Vec2[], line: number, least: { readonly patch: number; readonly width: number } = { patch: LEAST_PATCH, width: LEAST_WIDTH }): boolean => {
  const { area, width } = sizeOf(ring);
  return area >= least.patch * line * line && width >= least.width * line;
};

const totalOf = (rings: readonly Vec2[][]): number => rings.reduce((sum, ring) => sum + areaOf(ring), 0);

const withoutScraps = (rings: readonly Vec2[][]): Vec2[][] => {
  const largest = Math.max(...rings.map(areaOf), 0);
  return rings.filter((ring) => areaOf(ring) >= LEAST_PIECE * largest);
};

const pathOf = (rings: readonly Vec2[][]): string => rings.map((corners) => polyline(corners) + CLOSE).join('');

/** Whether enough is seen of a muscle to be read as that muscle. */
const isEnough = (seen: number, whole: number, line: number): boolean =>
  seen >= LEAST_SHARE * whole && (seen >= LITTLE.patch * line * line || seen >= LITTLE.share * whole);

/** One side of a muscle on one part of the body. */
interface Laid {
  readonly part: BodyPart;
  readonly use: Use;
  readonly drawnUnder: DrawnUnder;
}

/** What is seen of a muscle that works, under the rings of those that are laid over it. What they leave as a crumb is not drawn. */
const patchesUnder = (skins: readonly Skin[], whole: readonly Vec2[][], { line, gap }: { readonly line: number; readonly gap: number }): DrawnUnder => {
  const box = boxOf(whole.flat());
  return (over) => {
    const near = over.filter((ring) => areNear(boxOf(ring), box, gap));
    if (near.length === 0) return { rings: whole, ground: whole };
    const left = withoutScraps(ringsOf(skins, ([x, y]) => inRings([x, y], near, gap)).filter((ring) => isPatch(ring, line, LEAST_LEFT)));
    const rings = totalOf(left) < LEAST_LEFT_SHARE * totalOf(whole) ? [] : left;
    return { rings, ground: rings };
  };
};

const layOut = (use: Use, part: BodyPart, stretches: Stretches, { scene, ctx }: { readonly scene: Scene; readonly ctx: RenderContext }): Laid[] => {
  if (stretches.every(isOnlyAnEdge)) return [];
  const skins = skinsOf(stretches, [0, 1], RUNGS);
  const whole = withoutScraps(ringsOf(skins).filter((ring) => isPatch(ring, scene.line)));
  if (!isEnough(totalOf(whole), wholeOf(skins), scene.line)) return [];
  const { style: { muscles }, skeleton } = ctx;
  if (use.state === 'engaged') return [{ part, use, drawnUnder: patchesUnder(skins, whole, { line: scene.line, gap: muscles.gap * ctx.proj.s }) }];
  const look = { least: isOnPatch(use) ? 0.8 : 1.2, breadth: breadthOf(skins), stripe: muscles.stripe * skeleton.scale * (isOnPatch(use) ? 1.3 : 1), unit: ctx.proj.s, gap: muscles.gap * ctx.proj.s };
  return [{ part, use, drawnUnder: stripesOf(stretches, look) }];
};

/** The two sides of a muscle on one part of the body, in the place of the first of them. */
const inPairs = (laid: readonly Laid[]): Laid[][] => {
  const pairs = new Map<string, Laid[]>();
  for (const each of laid) {
    const key = [muscleAndSide(each.use.id).muscle, each.use.state, each.use.isBoth, each.part.id].join();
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
    for (const each of [...shown].reverse()) {
      const { rings, ground } = each.drawnUnder(overOn(each.part));
      drawn.push({ ...each, rings, ground: isOnPatch(each.use) ? [] : ground });
    }
  }
  return drawn.filter(({ rings }) => rings.length > 0).reverse();
};

const patchOn = ({ part, use, rings, ground }: Laid & Drawn, { style, proj }: RenderContext): OnPart[] => {
  const { id, state } = use;
  const colour = groundOf(style);
  const { muscles } = style;
  return [
    isOnPatch(use)
      ? el('path', { 'data-part': 'stripe-gap', d: pathOf(rings), fill: colour, stroke: colour, 'stroke-width': muscles.gap * proj.s })
      : el('path', { 'data-part': 'muscle-gap', d: pathOf(ground), fill: colour, stroke: colour, 'stroke-width': 2 * muscles.gap * proj.s }),
    el('path', { 'data-muscle': id, 'data-muscle-state': state, d: pathOf(rings), fill: muscles[state] }),
  ].map((node) => ({ part, node }));
};

/** The strips of each muscle on each side. One that goes on over a joint comes in two. */
const inOnePiece = (strips: readonly Strip[]): Strip[][] => {
  const muscles: Strip[][] = [];
  for (const strip of strips) {
    if (strip.share[0] === 0) muscles.push([strip]);
    else muscles.at(-1)?.push(strip);
  }
  return muscles;
};

/** The muscles of the pose that are seen, each on its part. Under each is the ground a little wider all round, so two side by side stay two. */
export const visibleMuscles = (scene: Scene, lines: readonly PartLines[], ctx: RenderContext): OnPart[] => {
  const { style: { figure, muscles }, skeleton, proj } = ctx;
  if (!muscles.show) return [];
  const margin = figure.strokeWidth / 2 + muscles.gap;
  const base = { toCamera: viewUnprojector(skeleton.camera)([0, 0, 1]), inPicture: depthProjector(ctx), margin, unit: proj.s, scale: skeleton.scale };
  const seerOn = seersIn(scene, margin * proj.s);
  const laid = usesOf(ctx.work).flatMap((use) => {
    const muscle = MUSCLES[muscleAndSide(use.id).muscle];
    return inOnePiece(stripsFor(use.id, skeleton.source)).flatMap((strips): Laid[] => {
      const part = scene.parts.find(({ id }) => id === strips[0]?.on);
      // The rings of the seat go round the hip, not round the middle of the body, and the two sides of it hardly meet.
      const apart = part?.id === 'torso' && !isOverTheMiddle(muscle) && !muscle.isOverHip ? FROM_MIDDLE * muscles.gap : null;
      const isAtLine = strips.length > 1 ? hidesAtLine(strips, lines, margin * proj.s) : (): boolean => false;
      const [first, ...others] = strips.flatMap((strip): Stretch[] => {
        const on = scene.parts.find(({ id }) => id === strip.on);
        if (on === undefined) return [];
        const isBare = seerOn(muscle, on);
        return [{ strip, sight: { ...base, apart, band: leastBandOf(use), across: acrossOf(use), isSeen: (point): boolean => isBare(point) && !isAtLine(point) } }];
      });
      return part === undefined || first === undefined ? [] : layOut(use, part, [first, ...others], { scene, ctx });
    });
  });
  return drawnUnderLater(laid).flatMap((each) => patchOn(each, ctx));
};
