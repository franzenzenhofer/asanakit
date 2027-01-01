/**
 * What no body can do, whatever a file says: a muscle is stretched only when the joints it runs over make it long. The
 * angles are measured on the solved figure, on the side that the entry names. The limits are wide: they find a wrong
 * muscle and a wrong side, and do not decide between two opinions.
 */
import { describe, expect, test } from 'vitest';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import { MUSCLE_IDS, solvePose, type LandmarkId, type PoseSpec, type Skeleton, type Vec3 } from '@franzenzenhofer/asanakit-engine';

const { poses } = bundledLibrary();

type Side = 'L' | 'R';
const SIDES: readonly Side[] = ['L', 'R'];

const way = ({ landmarks }: Skeleton, from: LandmarkId, to: LandmarkId): Vec3 =>
  [landmarks[to][0] - landmarks[from][0], landmarks[to][1] - landmarks[from][1], landmarks[to][2] - landmarks[from][2]];

const dot = (u: Vec3, v: Vec3): number => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];

const cross = (u: Vec3, v: Vec3): Vec3 => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];

const unit = (u: Vec3): Vec3 => [u[0] / Math.hypot(...u), u[1] / Math.hypot(...u), u[2] / Math.hypot(...u)];

const inDegrees = (radians: number): number => (radians * 180) / Math.PI;

/** 0 for a straight knee. */
const kneeBend = (body: Skeleton, side: Side): number =>
  inDegrees(Math.acos(Math.min(1, dot(unit(way(body, `hipJoint${side}`, `knee${side}`)), unit(way(body, `knee${side}`, `ankle${side}`))))));

/** 0 when the thigh goes on from the pelvis, more when it folds to the front, and less than 0 behind the body. */
const hipFlexion = (body: Skeleton, side: Side): number => {
  const up = unit(way(body, 'hipCenter', 'waist'));
  const front = unit(cross(way(body, 'hipJointR', 'hipJointL'), up));
  const thigh = way(body, `hipJoint${side}`, `knee${side}`);
  return inDegrees(Math.atan2(dot(thigh, front), -dot(thigh, up)));
};

/** How far the thigh is from straight down the pelvis, to the front or to the side. */
const hipOpening = (body: Skeleton, side: Side): number =>
  inDegrees(Math.acos(-dot(unit(way(body, `hipJoint${side}`, `knee${side}`)), unit(way(body, 'hipCenter', 'waist')))));

/** Whether the thigh points behind the body. Where it points to the side the flexion says little, and a few degrees are nothing. */
const isBehind = (body: Skeleton, side: Side): boolean => {
  const front = cross(way(body, 'hipJointR', 'hipJointL'), way(body, 'hipCenter', 'waist'));
  return inDegrees(Math.asin(dot(unit(way(body, `hipJoint${side}`, `knee${side}`)), unit(front)))) < -15;
};

const CAN_BE_LONG: Readonly<Record<string, (body: Skeleton, side: Side) => boolean>> = {
  hamstrings: (body, side) => kneeBend(body, side) <= 40 && hipOpening(body, side) >= 50 && !isBehind(body, side),
  gastrocnemius: (body, side) => kneeBend(body, side) <= 40,
  quadriceps: (body, side) => kneeBend(body, side) >= 75,
  hipFlexors: (body, side) => hipFlexion(body, side) <= 0,
  gluteus: (body, side) => hipFlexion(body, side) >= 60,
};

/** The sides of a muscle that a list names. */
const sidesIn = (list: readonly string[], muscle: string): readonly Side[] =>
  SIDES.filter((side) => list.includes(muscle) || list.includes(`${muscle}${side}`));

const impossible = (pose: PoseSpec): readonly string[] => {
  const body = solvePose(pose);
  return Object.entries(CAN_BE_LONG).flatMap(([muscle, isLong]) =>
    sidesIn(pose.muscles.stretched, muscle).filter((side) => !isLong(body, side)).map((side) =>
      `${muscle}${side}: knee bent ${Math.round(kneeBend(body, side))}, hip flexed ${Math.round(hipFlexion(body, side))}`));
};

/** Both on one side is true only where the muscle works while it is long: here the shins press back or down, and the front of the hips is open. */
const DOES_BOTH: Readonly<Record<string, readonly string[]>> = {
  dhanurasana: ['quadricepsL', 'quadricepsR'], 'parsva-dhanurasana': ['quadricepsL', 'quadricepsR'], ustrasana: ['quadricepsL', 'quadricepsR'],
};

describe('the muscles of a bundled pose', () => {
  test.each([...poses.values()].map((pose) => [pose.id, pose] as const))('%s: what is stretched is long, and on the right side', (_, pose) => {
    expect(impossible(pose)).toEqual([]);
  });

  test.each([...poses.values()].map((pose) => [pose.id, pose] as const))('%s: no side of a muscle works and is stretched without a reason', (id, { muscles }) => {
    const both = MUSCLE_IDS.flatMap((muscle) => {
      const working = sidesIn(muscles.engaged, muscle);
      return sidesIn(muscles.stretched, muscle).filter((side) => working.includes(side)).map((side) => `${muscle}${side}`);
    });
    expect(both).toEqual(DOES_BOTH[id] ?? []);
  });
});
