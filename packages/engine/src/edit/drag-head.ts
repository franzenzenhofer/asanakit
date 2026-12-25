/** Pulling the head: neck and head turn about the base of the neck as one, as far as the neck of a body goes. */
import { cervicalIssues } from '../anatomy/neck.js';
import { aimRotation, directionOf } from '../core/aim.js';
import { HEAD_CENTRE_ALONG } from '../core/body.js';
import { conjugateQuat, mulQuat, QUAT_IDENTITY, rotateVec3, rotationTo, slerpQuat, type Quat } from '../core/quat.js';
import { DEFAULT_RIG } from '../core/rig.js';
import type { AimDirection, BoneDef, BoneId, Skeleton } from '../core/types.js';
import { add3, len3, scale3, sub3, type Vec3 } from '../core/vec3.js';
import type { PoseSpecInput } from '../format/index.js';
import { aimBone } from './bone.js';
import { farthest, isNearer, LEAST_WAY, NOISE, towardTarget } from './farthest.js';
import { inRoomAfter, isOnFloor, supportWithout, type Posture, type Support } from './posture.js';
import { legalDirection } from './solved.js';
import { ROUNDING_TURN } from './limb.js';
import { angleBetween, turnTowardStart } from './two-bone-ik.js';
import { isTurnedOver, wholeDegreesAround, wholeTwist } from './whole-degrees.js';

export type HeadPoint = 'headTop' | 'headCenter';

const HEAD_BONES: readonly BoneId[] = ['neck', 'head'];

/** Neck and head point up at rest. */
const UP: Vec3 = [0, 1, 0];

/** Degrees that the neck is beyond its range, with the head turned this way. */
const neckExcess = (skeleton: Skeleton, head: Quat): number =>
  cervicalIssues({ ...skeleton, bones: { ...skeleton.bones, head: { ...skeleton.bones.head, orientation: head } } })
    .reduce((sum, issue) => sum + ('beyond' in issue ? issue.beyond : 0), 0);

interface HeadPull {
  readonly posture: Posture;
  readonly support: Support;
  readonly point: HeadPoint;
  readonly maxTurn: number;
}

/** The base of the neck, and from there to the end of the neck and to the pulled point. */
const seenFromNeck = ({ posture: { skeleton }, point }: HeadPull, at: Vec3 = skeleton.landmarks[point]): Vec3 =>
  sub3(at, skeleton.bones.neck.start);

const lowestTurned = ({ posture: { skeleton: { bones } } }: HeadPull, turn: Quat): number =>
  bones.neck.start[1] + Math.min(...[bones.neck.end, bones.head.end].map((end) => rotateVec3(turn, sub3(end, bones.neck.start))[1]));

/** The turn of neck and head that brings the pulled point into line with the target, as far as the neck and the floor allow. */
const turnFor = (pull: HeadPull, target: Vec3): Quat => {
  const { posture: { skeleton }, support } = pull;
  const { orientation } = skeleton.bones.head;
  const allowed = neckExcess(skeleton, orientation) + NOISE;
  const point = seenFromNeck(pull);
  const pointOf = (turn: Quat): Vec3 => add3(skeleton.bones.neck.start, rotateVec3(turn, point));
  return towardTarget(QUAT_IDENTITY, target, {
    pointOf,
    advance: (turn, to) => {
      const more = turnTowardStart(rotateVec3(turn, point), seenFromNeck(pull, to), len3(point) / 2, pull.maxTurn);
      return farthest(turn, (share) => {
        const next = mulQuat(slerpQuat(QUAT_IDENTITY, more, share), turn);
        const isFree = isOnFloor(lowestTurned(pull, next), support.floor) &&
          angleBetween(point, rotateVec3(next, point)) <= pull.maxTurn - ROUNDING_TURN;
        return isFree && neckExcess(skeleton, mulQuat(next, orientation)) <= allowed ? next : null;
      });
    },
  });
};

interface WrittenBone {
  readonly direction: AimDirection;
  /** How the bone is drawn with that direction, in the room. */
  readonly drawn: Quat;
}

/** The ways to write a turned bone in whole degrees. The roll it had is written where it was before or where its own would flip. */
const writtenBones = ({ posture: { skeleton, aim, toRoot } }: HeadPull, id: 'neck' | 'head', turn: Quat): readonly WrittenBone[] => {
  const def = DEFAULT_RIG.bones.find((bone) => bone.id === id) as BoneDef;
  const before = skeleton.bones[id].orientation;
  const [toRoom, now] = [conjugateQuat(toRoot), mulQuat(turn, before)];
  const went = angleBetween(rotateVec3(before, def.dir), rotateVec3(now, def.dir));
  // Nothing shows the roll of a neck but a head that hangs on it by joint angles.
  // A `twist` of 0 is the default, so it is nobody's word.
  const keepsRoll = (aim[id]?.twist ?? 0) !== 0 || aim.head === undefined;
  return wholeDegreesAround(rotateVec3(toRoot, rotateVec3(now, def.dir)), 1).map((plain) => {
    const way = rotateVec3(toRoom, directionOf(plain));
    const pointed = mulQuat(toRoot, mulQuat(rotationTo(rotateVec3(now, def.dir), way), now));
    const rolled = legalDirection({ ...plain, twist: wholeTwist(def, plain, pointed) });
    const flips = id === 'head' && isTurnedOver(rolled, went);
    const direction = keepsRoll || flips ? rolled : plain;
    return { direction, drawn: mulQuat(toRoom, aimRotation(def, direction)) };
  });
};

interface HeadWay {
  readonly neck: WrittenBone;
  /** Null for a head that hangs on the neck by joint angles and goes along. */
  readonly head: WrittenBone | null;
  readonly skull: Quat;
  /** Where the pulled point and the lowest point of neck and head are. */
  readonly point: Vec3;
  readonly lowest: number;
}

const headWay = (pull: HeadPull, neck: WrittenBone, head: WrittenBone | null): HeadWay => {
  const { posture: { skeleton: { bones } }, point } = pull;
  const skull = head?.drawn ?? mulQuat(neck.drawn, mulQuat(conjugateQuat(bones.neck.orientation), bones.head.orientation));
  const base = add3(bones.neck.start, scale3(rotateVec3(neck.drawn, UP), bones.neck.length));
  const along = scale3(rotateVec3(skull, UP), bones.head.length);
  const top = add3(base, along);
  const pulled = point === 'headTop' ? top : add3(base, scale3(along, HEAD_CENTRE_ALONG));
  return { neck, head, skull, point: pulled, lowest: Math.min(bones.neck.start[1], base[1], top[1]) };
};

/** Neck and head in whole degrees, nearest to the turn, with the neck no worse off than before. Null if nothing is nearer. */
const pulledHead = (pull: HeadPull, target: Vec3): HeadWay | null => {
  const { posture: { skeleton, aim }, support, point } = pull;
  const turn = turnFor(pull, target);
  const ideal = add3(skeleton.bones.neck.start, rotateVec3(turn, seenFromNeck(pull)));
  if (!isNearer(ideal, skeleton.landmarks[point], target, LEAST_WAY * skeleton.scale)) return null;
  const allowed = neckExcess(skeleton, skeleton.bones.head.orientation) + NOISE;
  const heads = aim.head === undefined ? [null] : writtenBones(pull, 'head', turn);
  const miss = (way: HeadWay): number => len3(sub3(way.point, ideal));
  const ways = writtenBones(pull, 'neck', turn).flatMap((neck) => heads.map((head) => headWay(pull, neck, head)));
  const turned = (from: Quat, to: Quat): number => angleBetween(rotateVec3(from, UP), rotateVec3(to, UP));
  const { neck: { orientation: neckBefore }, head: { orientation: skullBefore } } = skeleton.bones;
  const best = [...ways].sort((a, b) => miss(a) - miss(b)).find(({ neck, skull, lowest }) =>
    Math.max(turned(neckBefore, neck.drawn), turned(skullBefore, skull)) <= pull.maxTurn &&
    isOnFloor(lowest, support.floor, skeleton.scale) && neckExcess(skeleton, skull) <= allowed);
  return best !== undefined && isNearer(best.point, skeleton.landmarks[point], target, NOISE) ? best : null;
};

/** The pose with its head pulled toward a point. */
export const pullHead = (posture: Posture, point: HeadPoint, { target, maxTurn }: { target: Vec3; maxTurn: number }): PoseSpecInput => {
  const pull: HeadPull = { posture, point, maxTurn, support: supportWithout(posture, HEAD_BONES) };
  const way = inRoomAfter(target, pull.support.rest, (to) => {
    const result = pulledHead(pull, to);
    return result === null ? null : { result, lowest: result.lowest };
  });
  if (way === null) return posture.pose;
  const necked = aimBone(posture.pose, 'neck', { twist: undefined, ...way.neck.direction });
  return way.head === null ? necked : aimBone(necked, 'head', { twist: undefined, ...way.head.direction });
};
