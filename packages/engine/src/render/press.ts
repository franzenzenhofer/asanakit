/**
 * A body gives way where it rests. Its joints are on the floor in the skeleton, or nearly, and around each there is another
 * thickness of flesh: with the hips on the mat the heels of a stiff body would hang in the air. So each part that is as near
 * to the floor as `contact` allows is laid on it, and the bones between the parts go along a little.
 */
import { boundsOfPoints3 } from '../core/bounds.js';
import { mulQuat, rotationTo } from '../core/quat.js';
import { boneEndingAt } from '../core/skeleton.js';
import { HEAD_CENTRE_ALONG } from '../core/body.js';
import type { BoneDef, BoneId, BoneSegment, LandmarkId, Rig, Skeleton } from '../core/types.js';
import { add3, len3, lerp3, scale3, sub3, type Vec3 } from '../core/vec3.js';
import { TOUCHES_FLOOR } from '../format/relations.js';

/** A place where bones meet: the end of a bone, or the hips, where the first one starts. */
type Joint = BoneId | 'root';

type Heights = Readonly<Partial<Record<Joint, number>>>;

/** How high a part is above the floor, as it is drawn. */
export type HeightOf = (skeleton: Skeleton, part: LandmarkId) => number;

/** In statures: what lint calls a contact, and what a style adds to a body with a larger head and a line round it. */
export const ON_THE_FLOOR = TOUCHES_FLOOR + 0.006;

/** In statures. A part this high is in the air and stays there. Between the two heights a part is drawn down the less, the higher it is. */
const IN_THE_AIR = 0.05;

/** How much harder it is to shorten a bone than to turn it, and to turn a hand, a foot or the head than another bone. */
const UPRIGHT = 10;
const STIFF = 10;

/** How strongly every joint holds on to its place, against a bone of the length 1 that pulls with the strength 1. */
const AT_REST = 3;

/** So strong that nothing else counts. */
const FIRM = 1e6;

/** A foot that is turned touches the floor with another point. After this many steps what is left cannot be seen. */
const STEPS = 3;

/** In statures: a part that is this near to its place is there. */
export const TOO_LITTLE = 5e-4;

const isStiff = (id: BoneId): boolean => /^(hand|foot|head)/.test(id);

/** The joint that carries a part. The nape and the crown belong to the chest and the skull, which have their own. */
export const jointOf = (part: LandmarkId): Joint | null => {
  if (part === 'hipCenter') return 'root';
  if (part === 'headCenter') return 'head';
  return part === 'headTop' ? null : boneEndingAt(part);
};

/** A part on the floor, or near it. */
export interface Resting {
  readonly part: LandmarkId;
  readonly joint: Joint;
  /** Where it goes, above the floor. */
  readonly height: number;
  readonly strength: number;
}

/** How strongly a part is drawn to its place: the less, the more it is in the air, from 0 to 1. */
export const pullOf = (inAir: number): number => Math.min(FIRM, (1 - inAir) / inAir);

const restingOn = (skeleton: Skeleton, heightOf: HeightOf): Resting[] =>
  (Object.keys(skeleton.landmarks) as LandmarkId[]).flatMap((part) => {
    const joint = jointOf(part);
    const height = heightOf(skeleton, part) / skeleton.scale;
    if (joint === null || height >= IN_THE_AIR) return [];
    const inAir = Math.max(0, (height - ON_THE_FLOOR) / (IN_THE_AIR - ON_THE_FLOOR));
    return [{ part, joint, height: inAir * IN_THE_AIR * skeleton.scale, strength: pullOf(inAir) }];
  });

/** A bone and the joint where it starts. */
interface Link {
  readonly id: BoneId;
  readonly start: Joint;
}

const startOf = ({ parent, attach }: BoneDef, rig: Rig): Joint => {
  const before = rig.bones.find(({ id }) => id === parent);
  if (before === undefined) return 'root';
  return attach === 'start' ? startOf(before, rig) : before.id;
};

const linksOfRig = new WeakMap<Rig, readonly Link[]>();

/** The bones of a rig, each after the one it hangs on. Every picture asks for them, and they are always the same. */
const linksOf = (rig: Rig): readonly Link[] => {
  const known = linksOfRig.get(rig) ?? rig.bones.map((def) => ({ id: def.id, start: startOf(def, rig) }));
  linksOfRig.set(rig, known);
  return known;
};

const stiffnessOf = ({ id, start, end }: BoneSegment, scale: number): number => {
  const [x, y, z] = sub3(end, start);
  const length = len3([x, y, z]);
  return (scale / length) * (1 + UPRIGHT * (y / length) ** 2) * (isStiff(id) ? STIFF : 1);
};

/**
 * How far each joint goes up or down when some are pulled and every bone is a spring: the place of least effort. The bones are a
 * tree, so it is found exactly, from the tips to the hips and back.
 */
const settle = (skeleton: Skeleton, pulls: readonly { readonly joint: Joint; readonly by: number; readonly strength: number }[]): Heights => {
  const hold: Partial<Record<Joint, { weight: number; pull: number }>> = {};
  const at = (joint: Joint): { weight: number; pull: number } => (hold[joint] ??= { weight: AT_REST, pull: 0 });
  const add = (joint: Joint, weight: number, pull: number): void => {
    at(joint).weight += weight;
    at(joint).pull += pull;
  };
  for (const { joint, by, strength } of pulls) add(joint, strength, strength * by);
  const bones = linksOf(skeleton.rig).map(({ id, start }) => ({ id, start, spring: stiffnessOf(skeleton.bones[id], skeleton.scale) }));
  for (const { id, start, spring } of [...bones].reverse()) {
    const { weight, pull } = at(id);
    add(start, (spring * weight) / (weight + spring), (spring * pull) / (weight + spring));
  }
  const moved: Partial<Record<Joint, number>> = { root: at('root').pull / at('root').weight };
  for (const { id, start, spring } of bones) moved[id] = (at(id).pull + spring * (moved[start] ?? 0)) / (at(id).weight + spring);
  return moved;
};

const raised = ([x, y, z]: Vec3, by = 0): Vec3 => [x, y + by, z];

/** The same bone between two joints that have moved. It turns as little as it can. */
const between = (bone: BoneSegment, start: Vec3, end: Vec3): BoneSegment => {
  const way = sub3(end, start);
  if (start[1] - bone.start[1] === end[1] - bone.end[1]) return { ...bone, start, end };
  return { ...bone, start, end, length: len3(way), orientation: mulQuat(rotationTo(sub3(bone.end, bone.start), way), bone.orientation) };
};

const moveJoints = (skeleton: Skeleton, by: Heights): Skeleton => {
  const bones = { ...skeleton.bones };
  const ends: Vec3[] = [];
  for (const { id, start } of linksOf(skeleton.rig)) {
    const bone = bones[id];
    bones[id] = between(bone, raised(bone.start, by[start]), raised(bone.end, by[id]));
    ends.push(bones[id].start, bones[id].end);
  }
  const landmarks = { ...skeleton.landmarks };
  for (const id of Object.keys(landmarks) as LandmarkId[]) {
    const bone = boneEndingAt(id);
    if (bone !== null) landmarks[id] = bones[bone].end;
  }
  const bounds = boundsOfPoints3(ends);
  const inTrunk = { hipCenter: bones.pelvis.start, neckBase: bones.neck.start, headCenter: lerp3(bones.head.start, bones.head.end, HEAD_CENTRE_ALONG) };
  return { ...skeleton, bones, landmarks: { ...landmarks, ...inTrunk }, bounds, height: bounds.maxY - bounds.minY };
};

/** The figure with its head higher, or lower, by this much. Only the neck bends, or gets a little longer or shorter. */
export const raiseHead = (skeleton: Skeleton, by: number): Skeleton => moveJoints(skeleton, { neck: by, head: by });

/** The figure with these parts at the heights where they go. */
export const pressTo = (skeleton: Skeleton, resting: readonly Resting[], heightOf: HeightOf): Skeleton => {
  let pressed = skeleton;
  for (let step = 0; step < STEPS; step++) {
    const pulls = resting.map(({ part, joint, height, strength }) => ({ joint, strength, by: height - heightOf(pressed, part) }));
    if (pulls.every(({ by }) => Math.abs(by) < TOO_LITTLE * skeleton.scale)) return pressed;
    pressed = moveJoints(pressed, settle(pressed, pulls));
  }
  return pressed;
};

/** The figure with every part on the floor that is meant to lie there. */
export const pressOnFloor = (skeleton: Skeleton, heightOf: HeightOf): Skeleton => pressTo(skeleton, restingOn(skeleton, heightOf), heightOf);

/** What is this near to a joint, in the units of the room, is in it. */
const AT_JOINT = 1e-9;

/**
 * Where a point goes that is carried along when a figure moves from one place to another: with a joint if it is there, and
 * between the joints with each the more, the nearer it is.
 */
export const carryAlong = (point: Vec3, from: Skeleton, to: Skeleton): Vec3 => {
  let [total, way]: [number, Vec3] = [0, [0, 0, 0]];
  for (const id of Object.keys(from.landmarks) as LandmarkId[]) {
    const step = sub3(to.landmarks[id], from.landmarks[id]);
    const distance = len3(sub3(point, from.landmarks[id]));
    if (distance < AT_JOINT) return add3(point, step);
    const weight = distance ** -4;
    total += weight;
    way = add3(way, scale3(step, weight));
  }
  return add3(point, scale3(way, 1 / total));
};
