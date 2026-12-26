/**
 * How large a figure is drawn in its place on the screen, and where its floor lies.
 *
 * Left to itself the engine fits every picture and puts it into the middle, so in a row of cards one floor would be
 * higher than the next. Here all figures in places of one height stand on one line, as on one floor.
 */
import { HEAD_RADII, projectLandmarks, unproject, type LandmarkId, type PoseSpec, type RenderOptions, type Skeleton, type Stand } from '@franzenzenhofer/asanakit-engine';

/** In CSS pixels, whole ones. */
export interface Size {
  readonly width: number;
  readonly height: number;
}

/** What a picture has to show, in body heights: how wide it is, and how far it goes above the floor and below it. */
export interface Content {
  readonly width: number;
  readonly above: number;
  readonly below: number;
}

/** The same with its middle, in body heights to the right of the origin, for figures that are drawn in one and the same place. */
export interface PlacedContent extends Content {
  readonly middle: number;
}

/** The free edge around every drawing: `--s2` of the design. */
export const AIR = 8;

/** The engine leaves this much room around a figure, in body heights, also above its head and below its feet. */
const FOOT_ROOM = Math.max(HEAD_RADII.side, HEAD_RADII.up);

/** So long that the other direction alone decides how large the figure is. */
const ENDLESS = 1e4;

const LOWEST = 1e-6;

type Point = readonly [number, number, number];

const minus = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Point, b: Point): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/**
 * The engine tells how large a picture is only through the picture: in one that is far too wide the content reaches from
 * the upper edge to the lower one, and in one that is far too high from side to side. `unproject` says where in space
 * these edges are.
 */
export const contentOf = (pose: PoseSpec, options: RenderOptions): PlacedContent => {
  const cornerOf = (size: Size, x: number, y: number): Point =>
    unproject({ x, y, depth: 0 }, pose, { ...options, ...size, styleOverride: { padding: 0 } });
  const wide = { width: ENDLESS, height: 1 };
  const high = { width: 1, height: ENDLESS };
  const [top, bottom] = [cornerOf(wide, 0, 0), cornerOf(wide, 0, 1)];

  const upward = minus(top, bottom);
  const height = Math.hypot(...upward);
  const [left, right] = [cornerOf(high, 0, 0), cornerOf(high, 1, 0)];
  const across = minus(right, left);
  const width = Math.hypot(...across);
  return {
    width,
    middle: (dot(left, across) + dot(right, across)) / 2 / width,
    above: dot(top, upward) / height,
    below: -dot(bottom, upward) / height,
  };
};

/** The limbs, from the joint they turn about to their end. */
const LIMBS = [
  ['shoulderL', 'elbowL', 'wristL', 'handTipL'], ['shoulderR', 'elbowR', 'wristR', 'handTipR'],
  ['hipJointL', 'kneeL', 'ankleL', 'toeL'], ['hipJointR', 'kneeR', 'ankleR', 'toeR'],
] as const;

/**
 * How far below its shoulder or hip a hand or foot can be in a picture. It never goes below the floor, but a camera that looks down
 * shows the floor in front of the figure lower in the picture.
 */
const dropOf = (reach: number, height: number, elevation: number): number => {
  const tilt = (Math.abs(elevation) * Math.PI) / 180;
  if (reach * Math.cos(tilt) <= height) return reach;
  return Math.sqrt(Math.max(0, reach ** 2 - height ** 2)) * Math.sin(tilt) + height * Math.cos(tilt);
};

/** Where every hand and foot of this pose can get to while the trunk stays: all around its shoulder or hip, down to the floor. */
export const reachOf = (pose: PoseSpec, options: RenderOptions & { readonly skeleton: Skeleton; readonly camera: { readonly elevation: number } }): readonly PlacedContent[] => {
  // One unit is one body height, and the origin of the room is the origin of the picture.
  const places = projectLandmarks(pose, { ...options, width: 0, stand: { scale: 1, floor: 0, middle: 0 } });
  const { landmarks } = options.skeleton;
  const between = (one: LandmarkId, other: LandmarkId): number => Math.hypot(...minus(landmarks[one], landmarks[other]));
  return LIMBS.map(([root, middle, wrist, tip]) => {
    const reach = between(root, middle) + between(middle, wrist) + between(wrist, tip);
    const { x, y } = places[root];
    const drop = dropOf(reach, landmarks[root][1], options.camera.elevation);
    return { width: 2 * reach, middle: x, above: reach - y, below: Math.max(0, y + drop) };
  });
};

/** The room that figures need which stand side by side: in it each of them gets the same scale and the same floor. */
export const togetherOf = (contents: readonly Content[]): Content => ({
  width: Math.max(...contents.map(({ width }) => width)),
  above: Math.max(...contents.map(({ above }) => above)),
  below: Math.max(...contents.map(({ below }) => below)),
});

/** The room that figures need which take turns in one place: what is alike in them stays where it is, also from side to side. */
export const inTurnOf = (contents: readonly PlacedContent[]): PlacedContent => {
  const left = Math.min(...contents.map(({ middle, width }) => middle - width / 2));
  const right = Math.max(...contents.map(({ middle, width }) => middle + width / 2));
  return { ...togetherOf(contents), width: right - left, middle: (left + right) / 2 };
};

/**
 * The largest figure that has room in this place, on the floor that all places of this height share. None is drawn larger
 * than one that stands upright, or a squat would look like a giant beside it and need a floor of its own. A picture that
 * goes far below the floor, because the camera looks down on it, is lifted as far as it must be.
 */
export const standIn = ({ width, height }: Size, { width: across, above, below, middle }: Content & Partial<PlacedContent>): Stand => {
  const room = { width: Math.max(width - 2 * AIR, 1), height: Math.max(height - 2 * AIR, 1) };
  const upright = room.height / (1 + 2 * FOOT_ROOM);
  const line = height - AIR - FOOT_ROOM * upright;
  const scale = Math.min(upright, room.width / across, room.height / (above + below), (line - AIR) / Math.max(above, LOWEST));
  return { scale, floor: Math.min(line, height - AIR - below * scale), ...(middle === undefined ? {} : { middle }) };
};
