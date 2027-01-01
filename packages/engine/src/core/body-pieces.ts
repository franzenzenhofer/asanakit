/**
 * The body of a solved figure in space, as convex pieces: each is a few ellipsoids and everything between them. All its
 * measures come from the table in `body.ts`. The drawing of a body, the 3D figure and physics stand on these same pieces.
 */
import { type EllipsoidRadii, type EndRadii, HAND_AND_FOOT_PIECES, HEAD_RADII, LIMB_RADII } from './body.js';
import { ballAt, type Ellipsoid, partOnBone, scaledRadii } from './ellipsoid.js';
import { headFrame } from './head.js';
import { spineCurve, STATIONS_PER_BONE } from './spine-curve.js';
import type { BoneId, BoneSegment, Skeleton } from './types.js';

export interface BodyPiece {
  /** The bone it moves with. The trunk is one body: its pieces belong to the spine, the shoulders and the pelvis. */
  readonly bone: BoneId;
  readonly ellipsoids: readonly Ellipsoid[];
}

/** Where on the curve of the spine the girdles hold on to the trunk, counted in bones from the hips. */
const PELVIS_TOP = 0.5;
const ARMPIT = 2.5;
const NECK_ROOT = 3.5;

/** A piece of the trunk, in space or as somebody sees it. */
export interface TrunkPart<Round> {
  readonly bone: BoneId;
  readonly rounds: readonly Round[];
  /** Whether it is a piece of the upper half of the neck, on which the head sits. */
  readonly isNeck: boolean;
}

/** The joint in which a limb begins, as the ball of its table. */
export const rootBall = ({ bones, scale }: Skeleton, limb: BoneId): Ellipsoid => {
  const radii = LIMB_RADII[limb];
  if (radii === undefined) throw new Error(`The body table has no radius for ${limb}`);
  return ballAt(bones[limb].start, radii.start * scale);
};

/** The curve of a spine costs more than all the rest of a body, and five parts of it ask where they are. */
const sectionsOf = new WeakMap<Skeleton, readonly Ellipsoid[]>();

/** The trunk at every station of the spine. */
export const trunkSections = (skeleton: Skeleton): readonly Ellipsoid[] => {
  const known = sectionsOf.get(skeleton);
  if (known !== undefined) return known;
  const sections = spineCurve(skeleton).map(({ section, ...place }) => ({ ...place, radii: scaledRadii(section, skeleton.scale) }));
  sectionsOf.set(skeleton, sections);
  return sections;
};

/** The girdles reach out from the trunk to the balls of the shoulders and hips, where the arms and legs begin. */
export const girdles = <Round>(curve: readonly Round[], ballOf: (limb: BoneId) => Round): TrunkPart<Round>[] => {
  const at = (bones: number): Round => curve[bones * STATIONS_PER_BONE] as Round;
  return [
    { bone: 'pelvis', rounds: [ballOf('thighL'), ballOf('thighR'), at(0), at(PELVIS_TOP)], isNeck: false },
    { bone: 'clavicleL', rounds: [ballOf('upperArmL'), at(ARMPIT), at(NECK_ROOT)], isNeck: false },
    { bone: 'clavicleR', rounds: [ballOf('upperArmR'), at(ARMPIT), at(NECK_ROOT)], isNeck: false },
  ];
};

const SPINE = ['pelvis', 'spine', 'thorax', 'neck'] as const satisfies readonly BoneId[];

/** The trunk between its stations, and the girdles. */
export const trunkParts = <Round>(curve: readonly Round[], ballOf: (limb: BoneId) => Round): TrunkPart<Round>[] => [
  ...curve.slice(1).map((round, i) => ({
    bone: SPINE[Math.floor(i / STATIONS_PER_BONE)] as BoneId,
    rounds: [curve[i] as Round, round],
    isNeck: i >= NECK_ROOT * STATIONS_PER_BONE,
  })),
  ...girdles(curve, ballOf),
];

const limbPiece = ({ id, start, end }: BoneSegment, radii: EndRadii, scale: number): BodyPiece =>
  ({ bone: id, ellipsoids: [ballAt(start, radii.start * scale), ballAt(end, radii.end * scale)] });

/** An arm, a leg, a hand or a foot. */
export const piecesOnBone = (bone: BoneSegment, scale: number): BodyPiece[] => {
  const radii = LIMB_RADII[bone.id];
  if (radii !== undefined) return [limbPiece(bone, radii, scale)];
  const pieces = HAND_AND_FOOT_PIECES[bone.id] ?? [];
  return pieces.map((piece) => ({ bone: bone.id, ellipsoids: piece.map((part) => partOnBone(bone, part, scale)) }));
};

/** The head with the given radii in fractions of stature: a style may draw it a little larger than the body table has it. */
export const headPiece = (skeleton: Skeleton, radii: EllipsoidRadii = HEAD_RADII): BodyPiece => ({
  bone: 'head',
  ellipsoids: [{ centre: headFrame(skeleton).centre, orientation: skeleton.bones.head.orientation, radii: scaledRadii(radii, skeleton.scale) }],
});

/** From the hips to the base of the head, with the shoulders and the hip joints. */
export const trunkPieces = (skeleton: Skeleton): BodyPiece[] =>
  trunkParts(trunkSections(skeleton), (limb) => rootBall(skeleton, limb)).map(({ bone, rounds }) => ({ bone, ellipsoids: rounds }));

/** The arms and the legs, with hands and feet. */
export const limbPieces = ({ bones, scale }: Skeleton): BodyPiece[] =>
  Object.values(bones).flatMap((bone) => piecesOnBone(bone, scale));

export const bodyPieces = (skeleton: Skeleton): BodyPiece[] =>
  [...trunkPieces(skeleton), ...limbPieces(skeleton), headPiece(skeleton)];
