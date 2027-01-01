/**
 * Pulling an asana into another shape with a finger: which parts of the body can be pulled, and what becomes of the asana when one
 * of them goes to another place in the room. Nothing here knows of a picture, so the 2D figure and the 3D figure can use the same.
 */
import {
  completePose, dragLandmark, lowestPoint, lowestPointOf, solvePose, touchingOf, validatePose,
  type BodySide, type BoneId, type DragLandmark, type LandmarkId, type PoseSpecInput, type Skeleton, type Vec3,
} from '@franzenzenhofer/asanakit-engine';

interface Part {
  /** In the middle of a sentence. */
  readonly name: string;
  /** What the finger holds. */
  readonly landmark: DragLandmark;
  /** The points that this part can stand or lie on. */
  readonly rests: readonly LandmarkId[];
  /** Points of the trunk that hold this part as long as they stay on the floor. */
  readonly heldBy?: readonly LandmarkId[];
  readonly side?: BodySide;
}

const PARTS = {
  head: { name: 'head', landmark: 'headCenter', rests: ['headTop', 'headCenter'] },
  handL: { name: 'left hand', landmark: 'handTipL', rests: ['wristL', 'handTipL'], side: 'left' },
  handR: { name: 'right hand', landmark: 'handTipR', rests: ['wristR', 'handTipR'], side: 'right' },
  elbowL: { name: 'left elbow', landmark: 'elbowL', rests: ['elbowL'], side: 'left' },
  elbowR: { name: 'right elbow', landmark: 'elbowR', rests: ['elbowR'], side: 'right' },
  hips: {
    name: 'hips', landmark: 'hipCenter', rests: ['hipCenter', 'hipJointL', 'hipJointR'],
    heldBy: ['waist', 'chest', 'neckBase', 'headCenter', 'headTop', 'shoulderL', 'shoulderR'],
  },
  kneeL: { name: 'left knee', landmark: 'kneeL', rests: ['kneeL'], side: 'left' },
  kneeR: { name: 'right knee', landmark: 'kneeR', rests: ['kneeR'], side: 'right' },
  footL: { name: 'left foot', landmark: 'toeL', rests: ['ankleL', 'toeL'], side: 'left' },
  footR: { name: 'right foot', landmark: 'toeR', rests: ['ankleR', 'toeR'], side: 'right' },
} as const satisfies Record<string, Part>;

export type PartId = keyof typeof PARTS;

/** From the head down, right before left as a list of the body is read from the front. */
export const PART_IDS = Object.keys(PARTS) as readonly PartId[];

const partOf = (id: PartId): Part => PARTS[id];

export const partName = (id: PartId): string => partOf(id).name;

/** The point of the body that its dot is on. */
export const landmarkOf = (id: PartId): DragLandmark => partOf(id).landmark;

/** The same part of the other side, or undefined for one that there is only once. */
export const twinOf = (id: PartId): PartId | undefined => {
  const { side } = partOf(id);
  if (side === undefined) return undefined;
  return (side === 'left' ? id.replace(/L$/, 'R') : id.replace(/R$/, 'L')) as PartId;
};

/**
 * A part that is pulled nearer to the floor than this, in body heights, goes down on it. It helps a finger and says nothing about the body.
 * It is more than the air that lint leaves under a part on the floor, so whatever is pulled that near goes down all the way.
 */
const SNAP = 0.03;

/** Where a part is, against the floor. */
type Footing = 'planted' | 'resting' | 'free';

const solved = (pose: PoseSpecInput): Skeleton => solvePose(completePose(pose));

/** The points of a part that lie on the floor, for the Studio as for lint. */
const touching = (skeleton: Skeleton, id: PartId): readonly LandmarkId[] => touchingOf(skeleton, partOf(id).rests);

/** Whether it keeps its place when the hips move. */
export const isPlanted = (pose: PoseSpecInput, id: PartId): boolean => partOf(id).rests.some((point) => pose.contact?.includes(point));

/** `planted`: it keeps its place when the hips move. `resting`: it lies on the floor, but goes along with the body. */
export const footingOf = (pose: PoseSpecInput, id: PartId): Footing => {
  if (isPlanted(pose, id)) return 'planted';
  return touching(solved(pose), id).length > 0 ? 'resting' : 'free';
};

/** Whether this part cannot be pulled, because the trunk it belongs to is held by the floor. */
export const isHeld = (pose: PoseSpecInput, id: PartId): boolean =>
  partOf(id).heldBy?.some((point) => pose.contact?.includes(point)) ?? false;

/** The asana with these points on the floor instead of those of the part. What did not change keeps its place in the list. */
const resting = (pose: PoseSpecInput, id: PartId, points: readonly LandmarkId[]): PoseSpecInput => {
  const { rests } = partOf(id);
  const now = pose.contact ?? [];
  const kept = now.filter((point) => points.includes(point) || !rests.includes(point));
  const contact = [...kept, ...points.filter((point) => !now.includes(point))];
  return contact.length === now.length && kept.length === now.length ? pose : { ...pose, contact };
};

/** Keeps a part that lies on the floor in its place from now on. */
export const plant = (pose: PoseSpecInput, id: PartId): PoseSpecInput => resting(pose, id, touching(solved(pose), id));

/** Lets a part go that the floor holds. Nothing moves yet, but the next pull takes it along. */
export const release = (pose: PoseSpecInput, id: PartId): PoseSpecInput => {
  const { rests, heldBy = [] } = partOf(id);
  return { ...pose, contact: (pose.contact ?? []).filter((point) => ![...rests, ...heldBy].includes(point)) };
};

/** One pull, from the moment when the finger went down. */
export interface PullOf {
  readonly part: PartId;
  /** The asana as it was then. */
  readonly start: PoseSpecInput;
  /** Its other side moves along, the mirrored way. */
  readonly bothSides: boolean;
}

/** The part, and the same one of the other side when that moves along. */
export const partsOf = ({ part, bothSides }: Pick<PullOf, 'part' | 'bothSides'>): readonly PartId[] => {
  const twin = bothSides ? twinOf(part) : undefined;
  return twin === undefined ? [part] : [part, twin];
};

/** How much air is between the skin of a part and the floor on which the body lies. */
const airUnder = (skeleton: Skeleton, id: PartId): number =>
  Math.min(...partOf(id).rests.map((point) => lowestPointOf(skeleton, point))) - lowestPoint(skeleton);

/** A part that comes near the floor goes down on it. The finger may be below the floor too, and the part never is. */
const snapped = (skeleton: Skeleton, id: PartId, [x, y, z]: Vec3): Vec3 => {
  const onFloor = skeleton.landmarks[landmarkOf(id)][1] - airUnder(skeleton, id);
  return [x, y - onFloor < SNAP * skeleton.scale ? onFloor : y, z];
};

/** What of these parts is on the floor after a change. One that stood there from the start keeps what its author said of it. */
export const withFooting = (pose: PoseSpecInput, start: PoseSpecInput, parts: readonly PartId[]): PoseSpecInput => {
  const skeleton = solved(pose);
  return parts.reduce((next, id) => {
    const now = touching(skeleton, id);
    const own = partOf(id).rests.filter((point) => start.contact?.includes(point));
    const stays = own.length > 0 && now.length > 0 && own.every((point) => now.includes(point));
    return resting(next, id, stays ? own : now);
  }, pose);
};

/**
 * The asana with the part one step nearer to a point of the room, or the same object when it gets no nearer. It is asked once for
 * each picture, with the asana that came out last, and goes on until that comes back.
 */
export const pulledTo = (pose: PoseSpecInput, pull: PullOf, target: Vec3): PoseSpecInput => {
  const { landmark } = partOf(pull.part);
  const own = partsOf(pull).flatMap((id) => partOf(id).rests);
  const planted = (pull.start.contact ?? []).filter((point) => !own.includes(point));
  const next = dragLandmark(pose, landmark, snapped(solved(pose), pull.part, target), { planted, start: pull.start, bothSides: pull.bothSides });
  return next === pose ? pose : withFooting(next, pull.start, partsOf(pull));
};

/** So many steps follow a finger that is gone. More than any way needs: a bone turns by 15 degrees in each. */
const LAST_STEPS = 12;

/** The rest of the way to the point where the finger left, in one go. */
export const pulledToEnd = (pose: PoseSpecInput, pull: PullOf, target: Vec3): PoseSpecInput => {
  let next = pose;
  for (let step = 0; step < LAST_STEPS; step += 1) {
    const further = pulledTo(next, pull, target);
    if (further === next) break;
    next = further;
  }
  return next;
};

/**
 * The asana with the side that it shows after a change on this side. One that was alike on both sides and is not any more shows the
 * side that was changed, and one that became alike shows none. Head and hips have no side, and nothing says which one is meant: it is the left.
 */
export const withSideOf = (pose: PoseSpecInput, side: BodySide = 'left'): PoseSpecInput => {
  for (const finding of validatePose(completePose(pose))) {
    if (finding.code === 'side-missing') return { ...pose, shows: side };
    if (finding.code === 'side-needless') {
      const alike = { ...pose };
      delete alike.shows;
      return alike;
    }
  }
  return pose;
};

/** After a pull of this part. */
export const withSide = (pose: PoseSpecInput, part: PartId): PoseSpecInput => withSideOf(pose, partOf(part).side);

/** What goes along when this bone is turned: an arm with its hand, a leg with its foot, and everything with the whole figure. */
export const hangingOn = (bone: BoneId | 'whole'): readonly PartId[] => {
  if (bone === 'whole') return PART_IDS;
  const side = bone.slice(-1) as 'L' | 'R';
  if (/^(clavicle|upperArm|forearm|hand)[LR]$/.test(bone)) return [`elbow${side}`, `hand${side}`];
  return /^(hip|thigh|shin|foot)[LR]$/.test(bone) ? [`knee${side}`, `foot${side}`] : [];
};
