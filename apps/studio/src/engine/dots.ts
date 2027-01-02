/** The dots that lie over a figure in 2D or in 3D: where they are, which one a finger means, and which point of the room is under a place. */
import { drawnLandmarks, projectLandmarks, solvePose, unproject, type PicturePoint, type PoseSpec, type Vec3 } from '@franzenzenhofer/asanakit-engine';
import { landmarkOf, PART_IDS, type PartId } from './drag.js';
import type { PlacedContent } from './frame.js';
import { pictureOf, type StyledView, type Size } from './render.js';
import type { Viewer } from './viewer.js';

/** A part in a picture: its place in pixels from the top left corner, and how near it is to who looks. */
export interface Dot extends PicturePoint {
  readonly part: PartId;
  /** The joint itself. A line figure draws some joints a little beside it, and the dot is where the lines are. */
  readonly joint: PicturePoint;
}

/** Where a picture is drawn, and the room it is fitted to for as long as somebody pulls. */
export interface PulledPicture {
  readonly view: StyledView;
  readonly size: Size;
  readonly room: PlacedContent;
}

/** Every dot of the picture that `Figure` draws with the same view and room. */
export const dotsIn = ({ view, size, room }: PulledPicture): readonly Dot[] => {
  const { pose, options } = pictureOf(view, size, { room });
  const [places, drawn] = [projectLandmarks(pose, options), drawnLandmarks(pose, options)];
  return PART_IDS.map((part) => ({ part, ...drawn[landmarkOf(part)], joint: places[landmarkOf(part)] }));
};

/** The point of the room under a place of this picture. */
export const pointIn = ({ view, size, room }: PulledPicture, place: PicturePoint): Vec3 => {
  const { pose, options } = pictureOf(view, size, { room });
  return unproject(place, pose, options);
};

/** All that a pull knows of the figure it pulls at. So it is the same pull in 2D and in 3D. */
export interface PulledView {
  readonly dots: readonly Dot[];
  readonly pointAt: (place: PicturePoint) => Vec3;
}

export const drawnView = (picture: PulledPicture): PulledView => ({ dots: dotsIn(picture), pointAt: (place) => pointIn(picture, place) });

/** The same for the 3D figure of this asana, as its camera sees it now. */
export const turnedView = ({ placeOf, pointAt }: Pick<Viewer, 'placeOf' | 'pointAt'>, pose: PoseSpec): PulledView => {
  const { landmarks } = solvePose(pose);
  const dotOf = (part: PartId): Dot => {
    const joint = placeOf(landmarks[landmarkOf(part)]);
    return { part, ...joint, joint };
  };
  return { dots: PART_IDS.map(dotOf), pointAt };
};

/** As much nearer as the width of a dot, in pixels: two dots that lie over each other are as good as one. */
const OVER_EACH_OTHER = 12;

/** Half the side of the square that a finger can hit, in pixels: `--hit` of the design. */
const REACH = 22;

/**
 * The dot that a finger means: the nearest one. Of those that lie over each other there the one that is picked already, and
 * else the one in front. So a hidden one can be picked in the list first, and then be pulled.
 */
export const dotAt = (dots: readonly Dot[], { x, y }: Pick<Dot, 'x' | 'y'>, picked: PartId | undefined): Dot | undefined => {
  const near = dots.map((dot) => ({ dot, away: Math.hypot(dot.x - x, dot.y - y) }))
    .filter(({ dot }) => Math.max(Math.abs(dot.x - x), Math.abs(dot.y - y)) <= REACH);
  const least = Math.min(...near.map(({ away }) => away));
  const [front] = near.filter(({ away }) => away <= least + OVER_EACH_OTHER)
    .toSorted((one, other) => Number(other.dot.part === picked) - Number(one.dot.part === picked) || one.away - other.away || other.dot.depth - one.dot.depth);
  return front?.dot;
};
