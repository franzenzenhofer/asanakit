/**
 * The parts of an outlined body: the trunk, the head, every segment of an arm or a leg, every hand and foot. Each is made
 * of convex pieces in space (`core/body-pieces.ts`). Here they are what the camera sees of them: the outline of each piece in
 * the picture with the depth of the body along it, and the depth of its surface at any place inside.
 */
import { LIMB_RADII } from '../../core/body.js';
import { headPiece, limbPieces, trunkPieces } from '../../core/body-pieces.js';
import { snap } from '../../core/snap.js';
import type { BoneId, Side } from '../../core/types.js';
import { sub, type Vec2 } from '../../core/vec2.js';
import type { Vec3 } from '../../core/vec3.js';
import type { RenderContext } from '../context.js';
import { headRadii } from '../head-shape.js';
import { type Outline, outlineOf } from './convex.js';
import { isHandOrFoot } from './hands-feet.js';
import { between, middlesOf, type Passage, type PassageAt, passageOfRound, passageOfTaper, type Round, roundOf } from './round.js';

export type PartId = BoneId | 'torso';

export interface PartPiece extends Outline {
  /** The depth of the body at each corner of the outline, where the line of sight just touches it. */
  readonly depths: readonly number[];
  readonly rounds: readonly Round[];
  readonly passageAt: PassageAt;
}

/** Where a part is joined to the one it grows out of. */
export interface Joint {
  readonly parent: PartId;
  readonly at: Vec3;
  /** Where the part goes from there in the picture. */
  readonly way: Vec2;
  /** Within this distance the two are one body with one skin, in picture units. */
  readonly reach: number;
}

export interface BodyPart {
  readonly id: PartId;
  readonly side: Side;
  readonly pieces: readonly PartPiece[];
  readonly joint: Joint | null;
}

/** Directions of an outline. On a figure 40 cm high its corners are at most a fifth of a millimetre off the curve. */
const CORNERS = 24;

/** The sine may differ between machines in its last bit. This is coarser than that, and finer than any picture. */
const DIRECTION_STEPS = 1e12;

/** They begin half a step beside the axes: straight up and straight across two round parts often reach equally far. */
const DIRECTIONS: readonly (readonly [number, number])[] = Array.from({ length: CORNERS }, (_, i) => {
  const angle = ((i + 0.5) / CORNERS) * 2 * Math.PI;
  return [snap(Math.cos(angle), DIRECTION_STEPS), snap(Math.sin(angle), DIRECTION_STEPS)];
});

/** Round parts that reach equally far, up to this many picture units, do so on every machine: then the first one counts. */
const SAME_REACH = 1e-9;

/** The outermost point of a round part in every direction of the picture, and how far it reaches there. */
interface Touches {
  readonly points: readonly Vec3[];
  readonly reaches: readonly number[];
}

const touchesOf = ({ centre: [cx, cy, cz], halfAxes: [a, b, c] }: Round): Touches => {
  const points: Vec3[] = [];
  const reaches: number[] = [];
  for (const [x, y] of DIRECTIONS) {
    const [onA, onB, onC] = [a[0] * x + a[1] * y, b[0] * x + b[1] * y, c[0] * x + c[1] * y];
    const size = Math.sqrt(onA * onA + onB * onB + onC * onC) || 1;
    points.push([
      cx + (a[0] * onA + b[0] * onB + c[0] * onC) / size,
      cy + (a[1] * onA + b[1] * onB + c[1] * onC) / size,
      cz + (a[2] * onA + b[2] * onB + c[2] * onC) / size,
    ]);
    reaches.push(cx * x + cy * y + size);
  }
  return { points, reaches };
};

/** The outline round several round parts: in every direction the one that reaches farthest. */
const bandOf = (all: readonly Touches[]): Vec3[] =>
  DIRECTIONS.map((_, i) => {
    let best = all[0] as Touches;
    for (const other of all) if ((other.reaches[i] as number) > (best.reaches[i] as number) + SAME_REACH) best = other;
    return best.points[i] as Vec3;
  });

/** What is nearest and what is farthest of several passages through one body. */
export const passageOfAll = (all: readonly PassageAt[]): PassageAt => (x, y) => {
  let [near, far] = [-Infinity, Infinity];
  for (const passageAt of all) {
    const passage = passageAt(x, y);
    if (passage === null) continue;
    near = Math.max(near, passage[0]);
    far = Math.min(far, passage[1]);
  }
  return near === -Infinity ? null : [near, far];
};

/** Round parts laid between two that are far apart, and between two neighbouring sections of the trunk. */
const FILLING = [0.25, 0.5, 0.75] as const;
const BETWEEN_SECTIONS = [0.5] as const;

const isTaper = (rounds: readonly Round[]): boolean => rounds.length === 2 && rounds.every(({ ball }) => ball !== null);

/** The round parts that stand for a piece, with those laid between them. */
const filled = (rounds: readonly Round[]): readonly Round[] => {
  const shares = rounds.length === 2 ? BETWEEN_SECTIONS : FILLING;
  return [...rounds, ...rounds.flatMap((a, i) => rounds.slice(i + 1).flatMap((b) => shares.map((share) => between(a, b, share))))];
};

const passageOfHull = (rounds: readonly Round[]): PassageAt =>
  isTaper(rounds) ? passageOfTaper(rounds[0] as Round, rounds[1] as Round) : passageOfAll(filled(rounds).map(passageOfRound));

const knownMiddles = new WeakMap<PartPiece, readonly [far: number, near: number]>();

/** From the farthest to the nearest depth that the middle of a passage through a piece can have. Each is asked about beside several others. */
export const middlesOfPiece = (piece: PartPiece): readonly [far: number, near: number] => {
  const known = knownMiddles.get(piece);
  if (known !== undefined) return known;
  const middles = (isTaper(piece.rounds) ? piece.rounds : filled(piece.rounds)).map(middlesOf);
  const reach = [Math.min(...middles.map(([far]) => far)), Math.max(...middles.map(([, near]) => near))] as const;
  knownMiddles.set(piece, reach);
  return reach;
};

/** Most pieces are never asked for their depth, so what it takes to answer is worked out at the first question. */
const atFirstQuestion = (make: () => PassageAt): PassageAt => {
  let made: PassageAt | null = null;
  return (x, y) => (made ??= make())(x, y);
};

/** Every round part is measured once, and the trunk has each of its sections in two pieces or more. */
type Measured = Map<Round, Touches>;

const pieceOf = (rounds: readonly Round[], measured: Measured): PartPiece => {
  const band = bandOf(rounds.map((round) => {
    const touches = measured.get(round) ?? touchesOf(round);
    measured.set(round, touches);
    return touches;
  }));
  return { ...outlineOf(band.map(([x, y]) => [x, y])), depths: band.map(([, , depth]) => depth), rounds, passageAt: atFirstQuestion(() => passageOfHull(rounds)) };
};

/** How far a joint reaches, in radii of its ball: a hand or a foot is one body with its limb as a whole. */
const REACH = { root: 1.3, limb: 1.2, tip: 3 } as const;

const jointOf = (id: BoneId, ctx: RenderContext): Joint | null => {
  const { bones, source } = ctx.skeleton;
  const above = source.rig.bones.find((bone) => bone.id === id)?.parent ?? null;
  const parent = above === null || LIMB_RADII[above] === undefined ? 'torso' : above;
  const radius = LIMB_RADII[id]?.start ?? LIMB_RADII[parent as BoneId]?.end;
  if (radius === undefined) return null;
  const [x, y] = ctx.proj.p(bones[id].start);
  const way = sub(ctx.proj.p(bones[id].end), [x, y]);
  const reach = isHandOrFoot(id) ? REACH.tip : parent === 'torso' ? REACH.root : REACH.limb;
  return { parent, at: [x, y, bones[id].depths[0] * ctx.proj.s], way, reach: reach * radius * source.scale * ctx.proj.s };
};

const trunkPart = (ctx: RenderContext): BodyPart => {
  const measured: Measured = new Map();
  // Neighbouring pieces share a section, so it is looked at once.
  const rounds = new Map<object, Round>();
  const seen = (ellipsoid: Parameters<typeof roundOf>[0]): Round => {
    const round = rounds.get(ellipsoid) ?? roundOf(ellipsoid, ctx);
    rounds.set(ellipsoid, round);
    return round;
  };
  const pieces = trunkPieces(ctx.skeleton.source).map(({ ellipsoids }) => pieceOf(ellipsoids.map(seen), measured));
  return { id: 'torso', side: 'center', pieces, joint: null };
};

const limbParts = (ctx: RenderContext): BodyPart[] => {
  const byBone = new Map<BoneId, PartPiece[]>();
  for (const { bone, ellipsoids } of limbPieces(ctx.skeleton.source)) {
    const pieces = byBone.get(bone) ?? [];
    pieces.push(pieceOf(ellipsoids.map((each) => roundOf(each, ctx)), new Map()));
    byBone.set(bone, pieces);
  }
  return [...byBone].map(([id, pieces]) => ({ id, side: ctx.skeleton.bones[id].side, pieces, joint: jointOf(id, ctx) }));
};

const headPart = (ctx: RenderContext): BodyPart => {
  const { bones, source } = ctx.skeleton;
  const rounds = headPiece(source, headRadii(ctx.style)).ellipsoids.map((each) => roundOf(each, ctx));
  const [x, y] = ctx.proj.p(bones.head.start);
  const at: Vec3 = [x, y, bones.head.depths[0] * ctx.proj.s];
  const reach = headRadii(ctx.style).up * source.scale * ctx.proj.s;
  return { id: 'head', side: 'center', pieces: [pieceOf(rounds, new Map())], joint: { parent: 'torso', at, way: sub(ctx.proj.p(bones.head.end), [x, y]), reach } };
};

/** All parts of the body. A style without a head has none. */
export const bodyParts = (ctx: RenderContext): BodyPart[] =>
  [trunkPart(ctx), ...limbParts(ctx), ...(ctx.style.head.shape === 'none' ? [] : [headPart(ctx)])];

/** Where the line of sight goes through a part, or null where it does not meet it. */
export const passageThrough = ({ pieces }: BodyPart, x: number, y: number): Passage | null => {
  let [near, far] = [-Infinity, Infinity];
  for (const { box, passageAt } of pieces) {
    if (x < box.minX || x > box.maxX || y < box.minY || y > box.maxY) continue;
    const passage = passageAt(x, y);
    if (passage !== null) [near, far] = [Math.max(near, passage[0]), Math.min(far, passage[1])];
  }
  return near === -Infinity ? null : [near, far];
};
