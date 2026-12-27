/** Left and right are mirror images in every edit of a pose: the mirrored pose, edited on its other side, is the edited pose, mirrored. */
import { describe, expect, it } from 'vitest';
import {
  completePose, dragLandmark, interpolatePose, LANDMARK_IDS, limitJoint, mirrorPose, reachContact, solvePose, turnJoint,
  type BoneId, type DragLandmark, type LandmarkId, type PoseFix, type PoseSpec, type PoseSpecInput, type Vec3,
} from '@franzenzenhofer/asanakit-engine';
import { bundledLibrary } from '@franzenzenhofer/asanakit';

const library = bundledLibrary().poses;
const poses = [...library.values()];

const poseOf = (id: string): PoseSpec => {
  const pose = library.get(id);
  if (pose === undefined) throw new Error(`There is no bundled pose ${id}`);
  return pose;
};

const otherSide = <Id extends string>(id: Id): Id =>
  id.replace(/[LR]$/, (side) => (side === 'L' ? 'R' : 'L')) as Id;

const landmarksOf = (pose: PoseSpecInput): Readonly<Record<LandmarkId, Vec3>> => solvePose(completePose(pose)).landmarks;

/** How far, in statures, a figure is from the mirror image of another one. */
const farFromImage = (pose: PoseSpecInput, other: PoseSpecInput): number => {
  const [here, there] = [landmarksOf(pose), landmarksOf(other)];
  return Math.max(...LANDMARK_IDS.map((id) => {
    const [[x, y, z], [otherX, otherY, otherZ]] = [here[id], there[otherSide(id)]];
    return Math.hypot(x + otherX, y - otherY, z - otherZ);
  }));
};

const SAME = 1e-9;

const PULLED: readonly DragLandmark[] = [
  'elbowL', 'elbowR', 'wristL', 'wristR', 'handTipL', 'handTipR', 'kneeL', 'kneeR', 'ankleL', 'ankleR', 'toeL', 'toeR',
  'hipCenter', 'hipJointL', 'hipJointR', 'headTop', 'headCenter',
];

const WAYS: readonly Vec3[] = [[0, -0.2, 0], [0, 0.2, 0], [0.2, 0, 0], [-0.2, 0, 0], [0, 0, 0.2], [0, 0, -0.2]];

const pulled = (pose: PoseSpecInput, landmark: DragLandmark, [x, y, z]: Vec3): PoseSpecInput => {
  const [atX, atY, atZ] = landmarksOf(pose)[landmark];
  return dragLandmark(pose, landmark, [atX + x, atY + y, atZ + z], { maxTurn: 180 });
};

const pulledApart = (pose: PoseSpec, landmark: DragLandmark, way: Vec3): number =>
  farFromImage(pulled(pose, landmark, way), pulled(mirrorPose(pose), otherSide(landmark), [-way[0], way[1], way[2]]));

describe('a pull', () => {
  // Another way for each part and each pose. All six ways of all of them take half a minute.
  it.each(PULLED.map((landmark, k) => [landmark, k] as const))('of the %s of every bundled pose is the mirrored pull on the other side', (landmark, k) => {
    const apart = poses.flatMap((pose, i) => {
      const way = WAYS[(i + k) % WAYS.length] as Vec3;
      return pulledApart(pose, landmark, way) > SAME ? [`${pose.id} ${way.join(' ')}`] : [];
    });
    expect(apart).toEqual([]);
  });

  // The knee of a foot that stays, pulled straight through to the other side; a head tipped back exactly between a nod and a side
  // bend; a head pulled over the neck to the opposite direction; hips between two feet that both hold them.
  it.each<[string, DragLandmark, Vec3]>([
    ['high-lunge', 'kneeR', [0, 0, -0.2]], ['bharadvajasana', 'headCenter', [0, 0, -0.2]],
    ['savasana', 'headCenter', [0, 0, 0.2]], ['baddha-virabhadrasana', 'hipCenter', [0, 0, 0.2]],
  ])('of %s at the %s is so where both ways are equally long', (id, landmark, way) => {
    expect(pulledApart(poseOf(id), landmark, way)).toBeLessThan(SAME);
  });
});

const fixedApart = (fix: PoseFix, other: PoseFix): number | string => {
  if (fix.fixed && other.fixed) return farFromImage(fix.pose, other.pose);
  return !fix.fixed && !other.fixed && fix.reason === other.reason ? 0 : 'only one side is repaired, or for another reason';
};

const ENDS: readonly LandmarkId[] = ['wristL', 'wristR', 'handTipL', 'handTipR', 'ankleL', 'ankleR', 'toeL', 'toeR'];

/** The pose that says of one more hand or foot that it is on the floor, repaired on both sides. */
const reachedApart = (pose: PoseSpec, landmark: LandmarkId): number | string => {
  const wanted = { ...pose, contact: [...pose.contact, landmark] };
  return fixedApart(reachContact(wanted, landmark), reachContact(mirrorPose(wanted), otherSide(landmark)));
};

describe('a hand or foot that is put on the floor', () => {
  it.each<[string, LandmarkId]>([
    ['padmasana', 'toeR'], ['padmasana', 'ankleR'], ['parighasana', 'ankleL'], ['siddhasana', 'ankleR'], ['skandasana', 'toeL'], ['vasisthasana', 'toeL'],
  ])('goes to the mirrored place in %s, %s', (id, landmark) => {
    expect(reachedApart(poseOf(id), landmark)).toBeLessThan(SAME);
  });

  // Lint is asked for every place that is tried, which takes its time. So it is one part of every second pose.
  it('goes there or stays in the air on both sides in the other bundled poses', () => {
    const apart = poses.filter((_pose, i) => i % 2 === 0).flatMap((pose, i) => {
      const landmark = ENDS[i % ENDS.length] as LandmarkId;
      if (pose.contact.includes(landmark)) return [];
      const far = reachedApart(pose, landmark);
      return typeof far === 'string' || far > SAME ? [`${pose.id} ${landmark} ${far}`] : [];
    });
    expect(apart).toEqual([]);
  });
});

/** The pelvis takes both legs along, so both feet have to be put back. */
describe('a joint', () => {
  it.each<[BoneId, 'flex' | 'abduct' | 'twist']>([['pelvis', 'abduct'], ['pelvis', 'flex'], ['hipR', 'twist'], ['spine', 'flex'], ['thorax', 'abduct']])(
    'that is turned, %s %s, is the mirrored joint turned the mirrored way', (bone, channel) => {
      const isMiddle = otherSide(bone) === bone && channel !== 'flex';
      const apart = poses.filter((pose) => farFromImage(
        turnJoint(pose, bone, channel, { by: -10 }), turnJoint(mirrorPose(pose), otherSide(bone), channel, { by: isMiddle ? 10 : -10 }),
      ) > SAME);
      expect(apart.map(({ id }) => id)).toEqual([]);
    });

  it('that is brought back into its range is so on both sides', () => {
    const apart = poses.filter((_pose, i) => i % 5 === 0).concat(poseOf('chaturanga-dandasana'), poseOf('utthan-pristhasana')).flatMap((pose) => {
      const aim = Object.fromEntries(Object.entries(pose.figure.aim).filter(([bone]) => bone !== 'spine'));
      const bent: PoseSpecInput = { ...pose, figure: { ...pose.figure, joints: { ...pose.figure.joints, spine: { abduct: 60 } }, aim } };
      const far = fixedApart(limitJoint(bent, 'spine'), limitJoint(mirrorPose(bent), 'spine'));
      return typeof far === 'string' || far > SAME ? [`${pose.id} ${far}`] : [];
    });
    expect(apart).toEqual([]);
  });
});

it('the way between two poses with a side is the mirrored way between their mirror images, also from the front to the back', () => {
  const [lunge, headstand] = [poseOf('utthita-hasta-padangusthasana'), poseOf('sirsasana')];
  for (const [a, b] of [[lunge, headstand], [headstand, lunge]] as const) {
    for (const t of [0.25, 0.5, 0.75]) {
      expect(farFromImage(interpolatePose(a, b, t), interpolatePose(mirrorPose(a), mirrorPose(b), t)), `${a.id} ${t}`).toBeLessThan(SAME);
    }
  }
});
