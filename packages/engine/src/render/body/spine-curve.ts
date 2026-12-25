/**
 * The spine as a smooth curve, for drawing only. The solver has four stiff bones from the hips to the head, a body has
 * none: a cat and a wheel are round. The curve passes through every joint of the solved figure, so the pose stays the same.
 *
 * Every place on it has a cross section and a frame. The frame turns evenly from bone to bone, so a twist is spread over
 * the trunk as it is in a body.
 */
import { type EllipsoidRadii, TRUNK_SECTIONS } from '../../core/body.js';
import { axisAngleDeg, mulQuat, type Quat, rotateVec3, rotationTo, slerpQuat } from '../../core/quat.js';
import type { BoneSegment, Skeleton } from '../../core/types.js';
import { dot3, sub3, type Vec3 } from '../../core/vec3.js';

/** A place on the curve. */
export interface Station {
  readonly centre: Vec3;
  /** The frame of the section: its `side` lies along x, its `up` along y, its `front` along z. */
  readonly orientation: Quat;
  /** In fractions of stature, like the table it comes from. */
  readonly section: EllipsoidRadii;
}

/** A place between two joints of the spine: on which bone, counted from the pelvis, and how far along it, from 0 to 1. */
interface Place {
  readonly bone: number;
  readonly share: number;
}

/**
 * A number that runs smoothly through the given ones, one at each joint: a uniform Catmull-Rom spline
 * (https://en.wikipedia.org/wiki/Catmull%E2%80%93Rom_spline). At both ends it goes on as straight as it came.
 */
const smoothly = (values: readonly number[], { bone, share }: Place): number => {
  const at = (i: number): number => values[i] as number;
  const [from, to] = [at(bone), at(bone + 1)];
  const before = bone === 0 ? 2 * from - to : at(bone - 1);
  const after = bone + 2 === values.length ? 2 * to - from : at(bone + 2);
  const square = 2 * before - 5 * from + 4 * to - after;
  const cube = 3 * (from - to) + after - before;
  return from + 0.5 * share * (to - before + share * (square + share * cube));
};

const HALF_TURN = axisAngleDeg([0, 1, 0], 180);

const isTurnedAway = (frame: Quat, from: Quat): boolean =>
  dot3(rotateVec3(frame, [1, 0, 0]), rotateVec3(from, [1, 0, 0])) < 0;

/**
 * The frames of the bones, from the pelvis up. A cross section is the same after half a turn about the spine, so of a frame
 * and its half turn the one nearer to the bone below is taken. Between those two the trunk never turns the long way round.
 */
const framesOf = (bones: readonly BoneSegment[]): readonly Quat[] =>
  bones.reduce<Quat[]>((frames, { orientation }) => {
    const below = frames.at(-1) ?? orientation;
    return [...frames, isTurnedAway(orientation, below) ? mulQuat(orientation, HALF_TURN) : orientation];
  }, []);

/**
 * The frame between the hip joints. A pose may lean the bone `pelvis` and keep the hips level, as in a triangle pose: then
 * the seat is where the hips are, and the lean begins above it.
 */
const hipFrame = ({ bones: { pelvis }, landmarks: { hipJointL, hipJointR } }: Skeleton): Quat => {
  const toTheLeft = rotateVec3(pelvis.orientation, [1, 0, 0]);
  return mulQuat(rotationTo(toTheLeft, sub3(hipJointL, hipJointR)), pelvis.orientation);
};

/** The frames at the joints: at the hips, then halfway between the two bones that meet, then as the last bone ends. */
const framesAtJoints = (skeleton: Skeleton, bones: readonly BoneSegment[]): readonly Quat[] => {
  const frames = framesOf(bones);
  const between = frames.slice(1).map((above, i) => slerpQuat(frames[i] as Quat, above, 0.5));
  return [hipFrame(skeleton), ...between, ...frames.slice(-1)];
};

/** What the spine has at each of its joints, from the hips to the base of the head. */
interface Joints {
  readonly points: readonly Vec3[];
  readonly frames: readonly Quat[];
}

const stationAt = ({ points, frames }: Joints, place: Place): Station => {
  const { bone, share } = place;
  const along = (axis: 0 | 1 | 2): number => smoothly(points.map((point) => point[axis]), place);
  const half = (size: keyof EllipsoidRadii): number => smoothly(TRUNK_SECTIONS.map((section) => section[size]), place);
  return {
    centre: [along(0), along(1), along(2)],
    orientation: slerpQuat(frames[bone] as Quat, frames[bone + 1] as Quat, share),
    section: { side: half('side'), front: half('front'), up: half('up') },
  };
};

/**
 * Stations on each bone, an even number, so that the middle of a bone is one. In the hollow of a deep bend two
 * neighbouring pieces meet at an angle. In marjaryasana it is 17 degrees with six stations and 25 with four.
 */
export const STATIONS_PER_BONE = 6;

/** The curve from the middle of the hips to the base of the head. The first station of every bone is its joint. */
export const spineCurve = (skeleton: Skeleton): readonly Station[] => {
  const { pelvis, spine, thorax, neck } = skeleton.bones;
  const bones = [pelvis, spine, thorax, neck];
  const joints: Joints = {
    points: [...bones.map(({ start }) => start), neck.end],
    frames: framesAtJoints(skeleton, bones),
  };
  const places = bones.flatMap((_, bone) =>
    Array.from({ length: STATIONS_PER_BONE }, (__, i): Place => ({ bone, share: i / STATIONS_PER_BONE })),
  );
  return [...places, { bone: bones.length - 1, share: 1 }].map((place) => stationAt(joints, place));
};
