import { describe, expect, it } from 'vitest';
import {
  BONE_IDS, borrowRegion, boneModeOf, completePose, parseAuthoredPose, parsePose, serializePose, solvePose, validatePose,
  type BodyRegion, type BoneId, type LandmarkId, type PoseSpec, type PoseSpecInput, type Skeleton, type Vec3,
} from '@franzenzenhofer/asanakit-engine';
import { bundledLibrary } from '@franzenzenhofer/asanakit';

/** In statures: about two hundredths of a millimetre on a person. */
const TOLERANCE = 1e-5;

/** Written out a second time on purpose: a bone that slips into the wrong region has to fail here. */
const HEAD: readonly BoneId[] = ['neck', 'head'];
const ARMS: readonly BoneId[] = ['clavicleL', 'upperArmL', 'forearmL', 'handL', 'clavicleR', 'upperArmR', 'forearmR', 'handR'];
const LEGS: readonly BoneId[] = ['hipL', 'thighL', 'shinL', 'footL', 'hipR', 'thighR', 'shinR', 'footR'];
const EXPECTED: Record<BodyRegion, { readonly carrier: BoneId; readonly bones: readonly BoneId[] }> = {
  arms: { carrier: 'thorax', bones: ARMS },
  legs: { carrier: 'pelvis', bones: LEGS },
  'upper-body': { carrier: 'pelvis', bones: ['spine', 'thorax', ...HEAD, ...ARMS] },
  head: { carrier: 'thorax', bones: HEAD },
};
const REGIONS = Object.keys(EXPECTED) as BodyRegion[];

/** Upright, level, bent, arched, twisted, turned, seated and upside down; aimed bones, joint angles and both. */
const MIXED = [
  'vrksasana', 'virabhadrasana-b', 'tadasana', 'padmasana', 'parivrtta-trikonasana',
  'matsyasana', 'bakasana', 'prasarita-padottanasana-c', 'ardha-matsyendrasana', 'sirsasana',
];

const { poses } = bundledLibrary();

const named = (id: string): PoseSpec => {
  const pose = poses.get(id);
  if (pose === undefined) throw new Error(`No bundled pose "${id}"`);
  return pose;
};

const solved = (pose: PoseSpecInput): Skeleton => solvePose(completePose(pose));

const minus = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const distance = (a: Vec3, b: Vec3): number => Math.hypot(...minus(a, b));

/** The three axes of a bone in the world: the columns of the matrix that its orientation stands for. */
const axesOf = ({ orientation: [x, y, z, w] }: Skeleton['bones'][BoneId]): readonly [Vec3, Vec3, Vec3] => [
  [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w)],
  [2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w)],
  [2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)],
];

/** A point as somebody sees it who sits on the carrier and turns with it. */
const seenFrom = (skeleton: Skeleton, carrier: BoneId, point: Vec3): Vec3 => {
  const [x, y, z] = axesOf(skeleton.bones[carrier]);
  const away = minus(point, skeleton.bones[carrier].start);
  return [dot(away, x) / skeleton.scale, dot(away, y) / skeleton.scale, dot(away, z) / skeleton.scale];
};

const plus = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

/** The end of a bone, and a point one stature away from it along each of its axes: these show how it is turned. */
const marksOn = (bone: Skeleton['bones'][BoneId]): readonly Vec3[] => [bone.end, ...axesOf(bone).map((axis) => plus(bone.end, axis))];

/** How far the worst mark on these bones is from its place in the other figure, both seen from the carrier. */
const misplaced = (a: Skeleton, b: Skeleton, { carrier, bones }: { carrier: BoneId; bones: readonly BoneId[] }): number =>
  Math.max(...bones.flatMap((id) => {
    const there = marksOn(b.bones[id]);
    return marksOn(a.bones[id]).map((mark, i) => distance(seenFrom(a, carrier, mark), seenFrom(b, carrier, there[i] as Vec3)));
  }));

/** How far the worst bone end moved in the room. */
const movement = (a: Skeleton, b: Skeleton): number => Math.max(...BONE_IDS.map((id) => distance(a.bones[id].end, b.bones[id].end)));

const entryOf = ({ figure }: PoseSpecInput, bone: BoneId): unknown => [figure?.joints?.[bone], figure?.aim?.[bone]];

/** Everything of a pose that borrowing must leave alone. */
const kept = (pose: PoseSpecInput, borrowed: readonly BoneId[]): unknown => ({
  ...pose,
  figure: { ...pose.figure, joints: undefined, aim: undefined },
  bones: BONE_IDS.filter((id) => !borrowed.includes(id)).map((id) => entryOf(pose, id)),
});

describe('arms of vrksasana on virabhadrasana-b', () => {
  const [tree, warrior] = [named('vrksasana'), named('virabhadrasana-b')];
  const result = borrowRegion(warrior, tree, 'arms');

  it('change only arm bones', () => {
    const changed = BONE_IDS.filter((id) => JSON.stringify(entryOf(result, id)) !== JSON.stringify(entryOf(warrior, id)));
    expect(changed).toEqual(ARMS.filter((id) => !id.startsWith('clavicle')));
  });

  it('have the hands in the same place relative to the chest', () => {
    const [from, to] = [solved(tree), solved(result)];
    for (const hand of ['wristL', 'handTipL', 'wristR', 'handTipR'] satisfies LandmarkId[]) {
      const [there, here] = [from, to].map((figure) => seenFrom(figure, 'thorax', figure.landmarks[hand])) as [Vec3, Vec3];
      expect(distance(there, here), hand).toBeLessThan(TOLERANCE);
    }
  });
});

describe.each(REGIONS)('%s of ten asanas on ten others', (region) => {
  const { bones } = EXPECTED[region];
  const cases = MIXED.flatMap((to) => MIXED.map((from) => {
    const [pose, donor] = [named(to), named(from)];
    return { name: `${from} on ${to}`, pose, donor, result: borrowRegion(pose, donor, region) };
  }));

  it('changes nothing but bones of the region', () => {
    for (const { name, pose, result } of cases) expect(kept(result, bones), name).toEqual(kept(pose, bones));
  });

  it('puts every borrowed bone where it is in the donor, seen from its carrier', () => {
    const wrong = cases.filter(({ donor, result }) => misplaced(solved(donor), solved(result), EXPECTED[region]) > TOLERANCE);
    expect(wrong.map(({ name }) => name)).toEqual([]);
  });

  it('gives each bone the way the donor gives it', () => {
    for (const { name, donor, result } of cases) {
      expect(bones.map((id) => boneModeOf(result, id)), name).toEqual(bones.map((id) => boneModeOf(donor, id)));
    }
  });

  it('can be written to a file and read again', () => {
    for (const { name, result } of cases) {
      expect(movement(solved(result), solvePose(parsePose(serializePose(result)))), name).toBeLessThan(TOLERANCE);
    }
  });

  it('writes no angle under "joints" that the joint does not have, such as a knee bent sideways', () => {
    const impossible = cases.filter(({ result }) =>
      validatePose(completePose(result)).some((issue) =>
        issue.code === 'joint-cannot' && result.figure?.joints?.[issue.bone] !== undefined));
    expect(impossible.map(({ name }) => name)).toEqual([]);
  });
});

it('changes nothing visible in any bundled pose that borrows from itself', () => {
  const moved = [...poses.values()].flatMap((pose) =>
    REGIONS.filter((region) => movement(solved(pose), solved(borrowRegion(pose, pose, region))) > TOLERANCE)
      .map((region) => `${pose.id} ${region}`));
  expect(moved).toEqual([]);
});

describe('borrowed legs', () => {
  const mountain = named('tadasana');
  const seated = borrowRegion(mountain, named('padmasana'), 'legs');

  it('let the figure down to the floor', () => {
    expect(solved(mountain).landmarks.hipCenter[1]).toBeGreaterThan(0.5);
    expect(solved(seated).landmarks.hipCenter[1]).toBeLessThan(0.1);
    expect(solved(seated).bounds.minY).toBeCloseTo(0, 9);
  });

  it('leave the contacts and the side as they are, and the check of the pose names what is no longer true', () => {
    const treeLegs = borrowRegion(mountain, named('vrksasana'), 'legs');
    expect(treeLegs.contact).toEqual(['toeL', 'toeR']);
    expect(validatePose(completePose(treeLegs))).toMatchObject([
      { code: 'contact-off-ground', landmark: 'toeR' }, { code: 'side-missing', landmark: 'ankleL' },
    ]);
  });
});

it('leaves the x- keys of both poses with their owners', () => {
  const withKey = (id: string, figure: string): PoseSpecInput =>
    parseAuthoredPose(`{ asanakit: 3, kind: pose, id: ${id}, name: P, figure: { ${figure} } }`);
  const pose = withKey('mine', 'joints: { upperArmL: { flex: 10, x-mine: 1 } }');
  const donor = withKey('theirs', 'joints: { upperArmL: { flex: 50, x-theirs: 2 }, forearmL: 90 }');
  expect(borrowRegion(pose, donor, 'arms').figure?.joints).toEqual({ upperArmL: { flex: 50, 'x-mine': 1 }, forearmL: 90 });
});
