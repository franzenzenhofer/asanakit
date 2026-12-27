import { describe, expect, it } from 'vitest';
import {
  addProp, completePose, LANDMARK_IDS, mirrorPose, parsePose, removeProp, serializePose, solvePose, validatePose,
  type BodyProp, type LandmarkId, type PoseSpecInput, type Prop, type Vec3,
} from '@franzenzenhofer/asanakit-engine';
import { bundledLibrary } from '@franzenzenhofer/asanakit';

const PROPS: readonly BodyProp[] = ['block', 'strap', 'wall', 'chair', 'bolster', 'blanket'];

const { poses } = bundledLibrary();
const pose = (id: string): PoseSpecInput => {
  const found = poses.get(id);
  if (found === undefined) throw new Error(`there is no ${id}`);
  return found;
};
const landmarks = (of: PoseSpecInput): Readonly<Record<LandmarkId, Vec3>> => solvePose(completePose(of)).landmarks;
const added = (id: string, type: BodyProp): PoseSpecInput => {
  const next = addProp(pose(id), type);
  if (next === null) throw new Error(`${id} has no use for a ${type}`);
  return next;
};
const only = <T extends BodyProp>(of: PoseSpecInput, type: T): Extract<Prop, { type: T }> => {
  const found = completePose(of).props.filter((prop): prop is Extract<Prop, { type: T }> => prop.type === type);
  if (found.length !== 1) throw new Error(`${found.length} props of the type ${type}`);
  return found[0] as Extract<Prop, { type: T }>;
};
const distance = (a: Vec3, b: Vec3): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const lowerHand = (of: PoseSpecInput): 'handTipL' | 'handTipR' => {
  const { handTipL, handTipR } = landmarks(of);
  return handTipL[1] < handTipR[1] ? 'handTipL' : 'handTipR';
};

const TRIANGLE = 'utthita-trikonasana';

describe('a block', () => {
  it('comes under the lower hand of Triangle, which lies on top of it, and nothing but that arm moves', () => {
    const hand = lowerHand(pose(TRIANGLE));
    const next = added(TRIANGLE, 'block');
    const block = only(next, 'block');
    expect(block.at).toBe(hand);
    const [before, after] = [landmarks(pose(TRIANGLE)), landmarks(next)];
    expect(Math.abs(after[hand][1] - block.height)).toBeLessThan(0.01);
    const side = hand.slice(-1);
    for (const id of LANDMARK_IDS.filter((each) => ![`elbow${side}`, `wrist${side}`, hand].includes(each))) {
      expect(distance(after[id], before[id]), id).toBeLessThan(1e-6);
    }
    expect(next.contact).not.toContain(hand);
  });

  it('goes again, and the hand is back on the floor where it was', () => {
    const back = removeProp(added(TRIANGLE, 'block'), 'block');
    const [before, after] = [landmarks(pose(TRIANGLE)), landmarks(back)];
    for (const id of LANDMARK_IDS) expect(distance(after[id], before[id]), id).toBeLessThan(0.003);
    expect(back.props).toEqual(pose(TRIANGLE).props);
    expect([...back.contact ?? []].sort()).toEqual([...pose(TRIANGLE).contact ?? []].sort());
  });

  it('comes under both hands when both are on the floor', () => {
    expect(added('adho-mukha-svanasana', 'block').props?.filter(({ type }) => type === 'block').map((prop) => 'at' in prop && prop.at)).toEqual(['handTipL', 'handTipR']);
  });

  it.each([
    ['no hand is on the floor', 'virabhadrasana-b'],
    ['somebody lies', 'savasana'],
    ['the hands carry the whole body', 'bakasana'],
    ['the hands are under the feet', 'padahastasana'],
  ])('is of no use when %s', (_, id) => expect(addProp(pose(id), 'block')).toBeNull());

  it('that was under a hand in the air goes without moving the hand', () => {
    const raised: PoseSpecInput = { ...pose('virabhadrasana-b'), props: [{ type: 'block', at: 'handTipL' }] };
    const next = removeProp(raised, 'block');
    expect(next.props).toEqual([]);
    expect(landmarks(next)).toEqual(landmarks(raised));
    expect(next.contact).toEqual(raised.contact);
  });

  it('in the middle of the body goes alone', () => {
    const raised: PoseSpecInput = { ...pose('setu-bandha-sarvangasana'), props: [{ type: 'block', at: 'hipCenter' }] };
    expect(removeProp(raised, 'block')).toEqual({ ...raised, props: [] });
  });
});

describe('what bears the body', () => {
  it('is a chair with its seat under the hips, as high as they are, and its back behind them', () => {
    const chair = only(added('utkatasana', 'chair'), 'chair');
    const { hipCenter, kneeL, kneeR } = landmarks(pose('utkatasana'));
    expect(chair.seatHeight).toBeCloseTo(hipCenter[1], 2);
    expect(chair.at[0]).toBeCloseTo(hipCenter[0], 2);
    expect(chair.at[1]).toBeCloseTo(hipCenter[2], 2);
    const ahead = [(kneeL[0] + kneeR[0]) / 2 - hipCenter[0], (kneeL[2] + kneeR[2]) / 2 - hipCenter[2]] as const;
    const yaw = (chair.yaw * Math.PI) / 180;
    expect(ahead[0] * Math.sin(yaw) + ahead[1] * Math.cos(yaw)).toBeGreaterThan(0.1);
  });

  it('is a bolster along the spine in the child\'s pose, and across under the hips in a squat', () => {
    for (const [id, part] of [['balasana', 'chest'], ['malasana', 'hipCenter']] as const) {
      const bolster = only(added(id, 'bolster'), 'bolster');
      const { [part]: middle, chest, hipCenter } = landmarks(pose(id));
      expect(bolster.diameter).toBeCloseTo(middle[1], 2);
      expect(bolster.at[0]).toBeCloseTo(middle[0], 2);
      const spine = [chest[0] - hipCenter[0], chest[2] - hipCenter[2]] as const;
      const yaw = (bolster.yaw * Math.PI) / 180;
      const along = Math.abs(spine[0] * Math.sin(yaw) + spine[1] * Math.cos(yaw)) / Math.hypot(...spine);
      expect(along).toBeCloseTo(part === 'chest' ? 1 : 0, 1);
    }
  });

  it('is a blanket under the hips of somebody who sits, and under the knees of somebody who kneels', () => {
    const { hipCenter } = landmarks(pose('sukhasana'));
    expect(only(added('sukhasana', 'blanket'), 'blanket').at[1]).toBeCloseTo(hipCenter[2], 2);
    const { kneeL, kneeR } = landmarks(pose('bharmanasana'));
    expect(only(added('bharmanasana', 'blanket'), 'blanket').at[1]).toBeCloseTo((kneeL[2] + kneeR[2]) / 2, 2);
  });

  it.each([['chair', 'sukhasana'], ['chair', 'tadasana'], ['bolster', 'phalakasana'], ['bolster', 'chaturanga-dandasana'], ['bolster', 'setu-bandha-sarvangasana'], ['blanket', 'tadasana']] as const)(
    'is no %s in %s', (type, id) => expect(addProp(pose(id), type)).toBeNull(),
  );
});

describe('a strap', () => {
  it('leads a hand to the foot that it does not reach', () => {
    const strap = only(added('navasana', 'strap'), 'strap');
    expect(strap.from).toMatch(/^handTip/);
    expect(strap.to).toMatch(/^toe/);
  });

  it('is between the hands when one of them is above the chest', () => {
    expect(only(added('anjaneyasana', 'strap'), 'strap')).toMatchObject({ from: 'handTipL', to: 'handTipR' });
  });

  it('is of no use to a hand that lies on a block', () => {
    expect(addProp(pose(TRIANGLE), 'strap')).toBeNull();
    expect(addProp(added(TRIANGLE, 'block'), 'strap')).toBeNull();
  });

  it.each(['tadasana', 'sukhasana', 'phalakasana'])('is of no use in %s', (id) => expect(addProp(pose(id), 'strap')).toBeNull());
});

it('a wall stands behind every figure and touches it: no part of the body is on its other side', () => {
  for (const [id, each] of poses) {
    if (each.props.some(({ type }) => type === 'wall')) continue;
    const { at, yaw } = only(added(id, 'wall'), 'wall');
    const angle = (yaw * Math.PI) / 180;
    const depths = Object.values(landmarks(each)).map(([x, , z]) => (x - at[0]) * Math.sin(angle) + (z - at[1]) * Math.cos(angle));
    expect(Math.min(...depths), id).toBeGreaterThan(-0.02);
    expect(Math.min(...depths), id).toBeLessThan(0.07);
  }
});

it('is at the feet of somebody who lies on the back', () => {
  const { at } = only(added('savasana', 'wall'), 'wall');
  const { headTop, ankleL } = landmarks(pose('savasana'));
  const from = (point: Vec3): number => Math.hypot(point[0] - at[0], point[2] - at[1]);
  expect(from(ankleL)).toBeLessThan(from(headTop));
});

it('every prop in every asana of the library can be stored, brings no fault of a joint, and goes again', () => {
  for (const [id, each] of poses) {
    const faults = (of: PoseSpecInput): number => validatePose(completePose(of)).filter(({ code }) => code.startsWith('joint')).length;
    for (const type of PROPS) {
      const next = addProp(each, type);
      if (next === null) continue;
      expect(completePose(parsePose(serializePose(next))).props, `${type} in ${id}`).toEqual(completePose(next).props);
      expect(faults(next), `${type} in ${id}`).toBeLessThanOrEqual(faults(each));
      expect(completePose(removeProp(next, type)).props.some((prop) => prop.type === type)).toBe(false);
    }
  }
});

it('is on the other side in the mirror image', () => {
  for (const type of PROPS) {
    const next = addProp(pose(TRIANGLE), type);
    const mirrored = addProp(mirrorPose(pose(TRIANGLE)), type);
    if (next === null) expect(mirrored).toBeNull();
    else expect(completePose(mirrored as PoseSpecInput).props, type).toEqual(completePose(mirrorPose(next)).props);
  }
});

it.each([50, 0, -5])('a prop that no file could hold is none: for a body whose hips are held at the height %i', (height) => {
  for (const { figure, ...rest } of poses.values()) {
    const held: PoseSpecInput = { ...rest, figure: { ...figure, grounded: false, root: { ...figure.root, position: [0, height, 0] } } };
    for (const type of PROPS) {
      const next = addProp(held, type);
      if (next !== null) expect(() => completePose(next), `${type} for ${rest.id}`).not.toThrow();
    }
  }
});
