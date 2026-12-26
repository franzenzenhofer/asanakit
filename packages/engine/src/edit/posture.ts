/** A pose with everything a pull asks about it, solved once. */
import type { Quat } from '../core/quat.js';
import { DEFAULT_RIG } from '../core/rig.js';
import { solveSkeleton } from '../core/skeleton.js';
import { BONE_IDS, type BoneId, type KinematicPose, type LandmarkId, type Skeleton } from '../core/types.js';
import { add3, len3, sub3, type Vec3 } from '../core/vec3.js';
import { completeFigure, resolveFigure, type PoseSpecInput } from '../format/index.js';
import { figureOf } from './bone.js';
import { NOISE } from './farthest.js';
import { intoRoot } from './solved.js';

export interface Posture {
  readonly pose: PoseSpecInput;
  readonly aim: KinematicPose['aim'];
  readonly grounded: boolean;
  readonly skeleton: Skeleton;
  /** From the room into the root, which every direction of `aim` counts from. */
  readonly toRoot: Quat;
}

export const postureOf = (pose: PoseSpecInput): Posture => {
  const figure = resolveFigure(completeFigure(figureOf(pose)));
  return {
    pose,
    aim: figure.aim,
    grounded: figure.grounded,
    skeleton: solveSkeleton(figure, DEFAULT_RIG),
    toRoot: intoRoot(figureOf(pose)),
  };
};

/** Between which heights the lowest point of the pulled part has to stay. */
export interface Floor {
  readonly above: number;
  readonly touching: number;
}

/** How far, in statures, rounding may lift the part off that carries the body. */
const LIFT_SLACK = 0.001;

/** Never below the floor, or the body would creep up on the pulled part. `rounded` is the stature for a part in whole degrees. */
export const isOnFloor = (lowest: number, { above, touching }: Floor, rounded = 0): boolean =>
  lowest >= above - NOISE && lowest <= touching + NOISE + LIFT_SLACK * rounded;

/** Something this near to the floor, in statures, carries the body: the 3.5 percent that lint leaves a floor contact. */
export const CARRIES = 0.035;

/** The height of the lowest end of all bones but these. */
export const lowestWithout = ({ bones }: Skeleton, left: readonly BoneId[]): number =>
  Math.min(...BONE_IDS.filter((id) => !left.includes(id)).flatMap((id) => [bones[id].start[1], bones[id].end[1]]));

/** What lies under a pull: the floor, and how high the rest of the body is above it. */
export interface Support {
  readonly floor: Floor;
  readonly rest: number;
}

/**
 * A grounded figure stands on its lowest point. So nothing is pulled below the floor, which would lift the body, and what
 * alone carries the body stays on the floor, or the body would fall after it.
 */
export const supportWithout = ({ skeleton, grounded }: Posture, moving: readonly BoneId[]): Support => {
  const { minY } = skeleton.bounds;
  const rest = lowestWithout(skeleton, moving);
  const isCarried = !grounded || rest <= CARRIES * skeleton.scale;
  return { floor: { above: Math.min(0, minY), touching: isCarried ? Infinity : minY }, rest: grounded ? rest : 0 };
};

/**
 * A pull whose target counts in the room as it is afterwards. A foot that is lifted off lets the body down onto the other
 * foot, if that was a little higher, and the finger is meant to be on the foot then.
 */
export const inRoomAfter = <T>(target: Vec3, rest: number, pull: (target: Vec3) => { result: T; lowest: number } | null): T | null => {
  const first = pull(target);
  const sink = first === null ? 0 : Math.min(first.lowest, rest);
  if (first === null || sink <= 0) return first?.result ?? null;
  return (pull(add3(target, [0, sink, 0])) ?? first).result;
};

/** How far rounding may move a planted hand or foot in one call, in statures. */
const STAYS = 0.01;

/**
 * Whether what is planted is still in its place, and on the floor for lint if it was. Rounding a knee that carries the figure can
 * lift all the rest a little, which only the solved pose shows.
 */
export const keepsPlanted = (before: Pick<Skeleton, 'landmarks' | 'scale'>, next: PoseSpecInput, planted: readonly LandmarkId[]): boolean => {
  const { landmarks } = postureOf(next).skeleton;
  const touching = CARRIES * before.scale;
  return planted.every((id) => {
    const [was, is] = [before.landmarks[id], landmarks[id]];
    return len3(sub3(is, was)) <= STAYS * before.scale && (is[1] <= touching || was[1] > touching);
  });
};
