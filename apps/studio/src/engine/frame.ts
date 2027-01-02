/**
 * How large a figure is drawn in its place on the screen, and where its floor lies.
 *
 * Left to itself the engine fits every picture and puts it into the middle, so in a row of cards one floor would be
 * higher than the next. Here all figures in places of one height stand on one line, as on one floor.
 */
import { HEAD_RADII, pictureBounds, projectLandmarks, type LandmarkId, type PoseSpec, type RenderOptions, type Skeleton, type Stand } from '@franzenzenhofer/asanakit-engine';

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

const LOWEST = 1e-6;

type Point = readonly [number, number, number];

const minus = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

/** All that a picture shows, as the engine draws it: a body lies on the floor there, and the solver has it a little lower. */
export const contentOf = (pose: PoseSpec, { styleOverride, ...options }: RenderOptions): PlacedContent => {
  const { minX, maxX, minY, maxY } = pictureBounds(pose, { ...options, styleOverride: { ...styleOverride, padding: 0 } });
  return { width: maxX - minX, middle: (minX + maxX) / 2, above: maxY, below: -minY };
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
  const placesFrom = (camera: NonNullable<RenderOptions['camera']>): ReturnType<typeof projectLandmarks> =>
    projectLandmarks(pose, { ...options, camera, width: 0, stand: { scale: 1, floor: 0, middle: 0 } });
  const places = placesFrom(options.camera);
  // As high as it is drawn: a body lies on the floor, so its joints are higher than those of the solver.
  const level = placesFrom('front');
  const { landmarks } = options.skeleton;
  const between = (one: LandmarkId, other: LandmarkId): number => Math.hypot(...minus(landmarks[one], landmarks[other]));
  return LIMBS.map(([root, middle, wrist, tip]) => {
    const reach = between(root, middle) + between(middle, wrist) + between(wrist, tip);
    const { x, y } = places[root];
    const drop = dropOf(reach, -level[root].y, options.camera.elevation);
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

/** The scale of a body that stands upright in this place. */
const uprightIn = ({ height }: Size): number => Math.max(height - 2 * AIR, 1) / (1 + 2 * FOOT_ROOM);

const standOnFloor = (size: Size, { width: across, above, below, middle }: Content & Partial<PlacedContent>, largest: number): Stand => {
  const room = { width: Math.max(size.width - 2 * AIR, 1), height: Math.max(size.height - 2 * AIR, 1) };
  const line = size.height - AIR - FOOT_ROOM * uprightIn(size);
  const scale = Math.min(largest, room.width / across, room.height / (above + below), (line - AIR) / Math.max(above, LOWEST));
  return { scale, floor: Math.min(line, size.height - AIR - below * scale), ...(middle === undefined ? {} : { middle }) };
};

/**
 * The largest figure that has room in this place, on the floor that all places of this height share. None is drawn larger
 * than one that stands upright, or a squat would look like a giant beside it and need a floor of its own. A picture that
 * goes far below the floor, because the camera looks down on it, is lifted as far as it must be.
 */
export const standIn = (size: Size, content: Content & Partial<PlacedContent>): Stand => standOnFloor(size, content, uprightIn(size));

/**
 * The same on the one line that the page draws for a whole row: whatever is lowest in the picture touches it. So a body that is
 * seen from above lies on it too, and keeps its direction of view. `own` is what this figure shows, where others share the room with it:
 * they have one scale, and one of them that goes far below its floor lifts none of the others from the line.
 */
export const standOnLine = ({ width, height }: Size, { width: across, above, below, middle }: Content & Partial<PlacedContent>, own: Content = { width: across, above, below }): Stand => {
  const upright = Math.max(height - 2 * AIR, 1) / (1 + 2 * FOOT_ROOM);
  const line = height - AIR - FOOT_ROOM * upright;
  const overLine = (content: Content): number => Math.max(0, content.below - FOOT_ROOM);
  const scale = Math.min(upright, Math.max(width - 2 * AIR, 1) / across, (line - AIR) / Math.max(above + overLine({ width: across, above, below }), LOWEST));
  return { scale, floor: line - overLine(own) * scale, ...(middle === undefined ? {} : { middle }) };
};

/**
 * For the one figure that a screen is about, which is compared with none: as large as its place allows, and in the middle of it.
 * A floor that is wider than the figure runs to the edge of the place.
 */
export const standFilling = ({ width, height }: Size, { width: across, above, below, middle }: PlacedContent): Stand => {
  const scale = Math.min(Math.max(width - 2 * AIR, 1) / across, Math.max(height - 2 * AIR, 1) / (above + below));
  return { scale, floor: (height + (above - below) * scale) / 2, middle };
};

/** From the lowest point of a body to its highest, in body heights. */
export const heightOf = ({ above, below }: Content): number => above + below - 2 * FOOT_ROOM;

/** How much larger than a body that stands a low one may be. With more it would look like a giant beside it. */
const LARGER = 1.4;

/** For a figure to be found among others by its shape: larger than beside them if it is low, and on the floor that all of them share. */
export const standLarge = (size: Size, content: PlacedContent): Stand => standOnFloor(size, content, LARGER * uprightIn(size));
