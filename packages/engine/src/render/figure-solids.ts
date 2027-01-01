/**
 * The figure of a style in space: what the 3D figure is built from, with every colour and thickness the style gives it.
 *
 * A style with a body has the body of the table (`core/body.ts`). A line figure is made of its lines in space too: each
 * is a round stick, as thick as its ink on paper. So one asana is one figure, on paper and in the room.
 */
import { bodyPoint, OUTER_TOES } from '../core/body.js';
import { type BodyPiece, headPiece, limbPieces, piecesOnBone, trunkPieces } from '../core/body-pieces.js';
import { ballAt, type Ellipsoid, lowestHeight } from '../core/ellipsoid.js';
import { lowestPointOf } from '../core/floor.js';
import { QUAT_IDENTITY, rotateVec3 } from '../core/quat.js';
import { moveSkeleton } from '../core/skeleton.js';
import type { BoneId, BoneSegment, LandmarkId, Side, Skeleton } from '../core/types.js';
import { add3, type Vec3 } from '../core/vec3.js';
import { inkWidth } from './hand.js';
import { headRadii } from './head-shape.js';
import { DOTTED_JOINTS } from './joints.js';
import { type Grounds, groundedParts, headRise, layLines } from './lines-on-floor.js';
import { ON_THE_FLOOR, pressOnFloor, raiseHead, TOO_LITTLE } from './press.js';
import type { Style } from './styles.js';

/** The line round a solid, as it is seen from everywhere. It lies on the surface and is this thick. */
export interface SolidOutline {
  readonly colour: string;
  readonly thickness: number;
}

/** A convex part of the figure: a few ellipsoids and everything between them. */
export interface FigureSolid {
  readonly part: `bone:${BoneId}` | `joint:${LandmarkId}`;
  readonly ellipsoids: readonly Ellipsoid[];
  readonly colour: string;
  readonly outline: SolidOutline | null;
}

const toneOf = (side: Side, { figure }: Style): string => (side === 'left' ? figure.strokeLeft : figure.stroke);

const halfLine = (width: number, { hand }: Style): number => inkWidth({ hand, width }) / 2;

/** An ellipsoid that is thinner than the line leaves no paper there, as in a picture. */
const shrunk = ({ radii: { side, up, front }, ...place }: Ellipsoid, by: number): Ellipsoid => {
  const less = (radius: number): number => Math.max(radius - by, 0);
  return { ...place, radii: { side: less(side), up: less(up), front: less(front) } };
};

/**
 * Paper with a line round it. On paper the line runs along the edge of a shape, half of it inside. So the solid of paper ends
 * where the line begins.
 */
const lined = (ellipsoids: readonly Ellipsoid[], paper: string, line: SolidOutline): Pick<FigureSolid, 'ellipsoids' | 'colour' | 'outline'> =>
  ({ ellipsoids: ellipsoids.map((each) => shrunk(each, line.thickness / 2)), colour: paper, outline: line });

const headSolid = (skeleton: Skeleton, style: Style): FigureSolid[] => {
  const { shape, fill, stroke, strokeWidth } = style.head;
  if (shape === 'none') return [];
  const line = { colour: stroke, thickness: 2 * halfLine(strokeWidth, style) };
  return [{ part: 'bone:head', ...lined(headPiece(skeleton, headRadii(style)).ellipsoids, fill, line) }];
};

/** Where the line of a bone ends: that of a foot at the outer toes, as on paper, and that of the neck at the chin. */
const lineEnd = (bone: BoneSegment, skeleton: Skeleton, style: Style): Vec3 => {
  if (bone.id === 'footL' || bone.id === 'footR') return bodyPoint(bone, OUTER_TOES, skeleton.scale);
  if (bone.id !== 'neck' || style.head.shape === 'none') return bone.end;
  const down: Vec3 = [0, -headRadii(style).up * skeleton.scale, 0];
  return add3(skeleton.landmarks.headCenter, rotateVec3(skeleton.bones.head.orientation, down));
};

/** The ink has one thickness, however large the figure is: a pen does not grow with what it draws. */
const lineSolids = (skeleton: Skeleton, style: Style): FigureSolid[] => {
  const radius = halfLine(style.figure.strokeWidth, style);
  return Object.values(skeleton.bones).filter(({ id }) => id !== 'head').map((bone) => ({
    part: `bone:${bone.id}`,
    ellipsoids: [ballAt(bone.start, radius), ballAt(lineEnd(bone, skeleton, style), radius)],
    colour: toneOf(bone.side, style),
    outline: null,
  }));
};

/** A filled body has the colour of its side, an outlined one is paper with a line in that colour. */
const bodySolid = ({ bone, ellipsoids }: BodyPiece, tone: string, { figure, background }: Style): FigureSolid => {
  const part = `bone:${bone}` as const;
  if (figure.body === 'solid') return { part, ellipsoids, colour: tone, outline: null };
  return { part, ...lined(ellipsoids, background, { colour: tone, thickness: figure.strokeWidth }) };
};

/** The trunk is in the middle and has the tone of the right side, like the spine. */
const bodySolids = (skeleton: Skeleton, style: Style): FigureSolid[] => [
  ...trunkPieces(skeleton).map((piece) => bodySolid(piece, style.figure.stroke, style)),
  ...limbPieces(skeleton).map((piece) => bodySolid(piece, toneOf(skeleton.bones[piece.bone].side, style), style)),
];

const dotSolids = (skeleton: Skeleton, style: Style): FigureSolid[] => {
  const { joints, jointRadius } = style.figure;
  if (joints !== 'dots') return [];
  return DOTTED_JOINTS.map((id) => ({
    part: `joint:${id}`,
    ellipsoids: [ballAt(skeleton.landmarks[id], jointRadius * skeleton.scale)],
    colour: toneOf(id.endsWith('L') ? 'left' : 'center', style),
    outline: null,
  }));
};

export const figureSolids = (skeleton: Skeleton, style: Style): FigureSolid[] => [
  ...(style.figure.body === 'line' ? lineSolids(skeleton, style) : bodySolids(skeleton, style)),
  ...headSolid(skeleton, style),
  ...dotSolids(skeleton, style),
];

/** Far below anything that can be seen: a figure that is this near to the floor already stays where it is. */
const TOUCHING = 1e-9;

const lowestOf = (solids: readonly FigureSolid[]): number =>
  Math.min(...solids.map(({ ellipsoids, outline }) => lowestHeight(ellipsoids) - (outline?.thickness ?? 0)));

const raise = (skeleton: Skeleton, by: number): Skeleton => moveSkeleton(skeleton, QUAT_IDENTITY, [0, by, 0]);

/** A hand lies on its palm or on the edge of its thumb, and not always on its fingers. */
const HANDS: Readonly<Partial<Record<LandmarkId, BoneId>>> = { handTipL: 'handL', handTipR: 'handR' };

/** How high a part of the body is, as this style draws it. Half of the line round a body is outside its skin. */
const drawnHeight = (skeleton: Skeleton, part: LandmarkId, style: Style): number => {
  const isHead = part === 'headCenter' || part === 'headTop';
  if (isHead && style.head.shape !== 'none') return lowestOf(headSolid(skeleton, style));
  const line = style.figure.body === 'outline' ? style.figure.strokeWidth / 2 : 0;
  const hand = HANDS[part];
  const skin = hand === undefined
    ? lowestPointOf(skeleton, part)
    : lowestHeight(piecesOnBone(skeleton.bones[hand], skeleton.scale).flatMap(({ ellipsoids }) => ellipsoids));
  return skin - line;
};

/** The floor, or the lowest joint of a figure that was posed under it. The head is laid on it, so it does not say where it is. */
const floorUnder = ({ bones }: Skeleton): number => Math.min(0, ...Object.values(bones).filter(({ id }) => id !== 'head').flatMap(({ id, start, end }) => (id === 'neck' ? [start[1]] : [start[1], end[1]])));

/**
 * A line figure with its head on the floor. Its lines have no body: a leg that lies on the floor is drawn on the line of the floor. Its
 * head has one, and lies there as the head of a body does. The neck gives way, and every other bone stays as it is.
 */
const headOnFloor = (skeleton: Skeleton, style: Style): Skeleton => {
  const over = drawnHeight(skeleton, 'headCenter', style) - floorUnder(skeleton);
  const isInAir = over > ON_THE_FLOOR * skeleton.scale;
  const isThere = Math.abs(over) < TOO_LITTLE * skeleton.scale;
  return style.head.shape === 'none' || isInAir || isThere ? skeleton : raiseHead(skeleton, -over);
};

/**
 * The figure where a picture has it: a body on the floor with its surface, and a line figure with its head and with the lines of all that
 * the pose says is there.
 */
export const setInPicture = (skeleton: Skeleton, style: Style, grounds: Grounds): Skeleton => {
  if (style.figure.body !== 'line') return setOnFloor(skeleton, style);
  const [parts, floor] = [groundedParts(grounds), floorUnder(skeleton)];
  const laid = layLines(skeleton, parts, floor);
  if (style.head.shape === 'none') return laid;
  const by = headRise(skeleton, drawnHeight(laid, 'headCenter', style) - floor, parts, style);
  return Math.abs(by) < TOO_LITTLE * skeleton.scale ? laid : raiseHead(laid, by);
};

/**
 * The figure on the floor and not in it. The solver puts the lowest joint on the floor, and a body is thicker than its
 * joints: the back of a lying figure would be under the mat. So the figure is raised by as much as it reaches below its
 * lowest joint, or below the floor if that joint is higher, and a body then rests with every part that is meant to
 * (`pressOnFloor`). A figure that floats stays where it is, and one that was posed under the floor is still seen there.
 */
export const setOnFloor = (skeleton: Skeleton, style: Style): Skeleton => {
  const floor = Math.min(0, skeleton.bounds.minY);
  if (style.figure.body === 'line') {
    const figure = headOnFloor(skeleton, style);
    const by = floor - lowestOf(figureSolids(figure, style));
    return by <= TOUCHING ? figure : raise(figure, by);
  }
  const rise = (figure: Skeleton): number => floor - lowestOf(figureSolids(figure, style));
  const first = rise(skeleton);
  if (first <= TOUCHING) return skeleton;
  const standing = raise(skeleton, first);
  const pressed = pressOnFloor(standing, (figure, part) => drawnHeight(figure, part, style) - floor);
  return raise(pressed, rise(pressed));
};
