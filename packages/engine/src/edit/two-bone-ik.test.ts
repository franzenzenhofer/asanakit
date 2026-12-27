import { describe, expect, it } from 'vitest';
import { axisAngleDeg, rotateVec3 } from '../core/quat.js';
import { add3, len3, scale3, sub3, type Vec3 } from '../core/vec3.js';
import { angleAround, angleBetween, closestReach, easyReach, farthestReach, reachFor, reachFromHinge, type TwoBones } from './two-bone-ik.js';

const WHOLE = { limit: 180, share: 1 };

/** An arm that hangs down and is bent forward about x by `now` degrees; the lower bone may end in a hand that sticks out. */
const arm = (now: number, hand: Vec3 = [0, 0, 0]): TwoBones => ({
  toMiddle: [0, -0.3, 0],
  toEnd: rotateVec3(axisAngleDeg([-1, 0, 0], now), add3([0, -0.25, 0], hand)),
  hinge: [-1, 0, 0],
  bend: { now, min: 0, max: 150 },
  outward: -1,
});

/** Where the hinge and the end are after the turn. */
const after = (bones: TwoBones, { upper, lower }: ReturnType<typeof reachFor>): { middle: Vec3; end: Vec3 } => {
  const middle = rotateVec3(upper, bones.toMiddle);
  return { middle, end: add3(middle, rotateVec3(lower, bones.toEnd)) };
};

const distance = (a: Vec3, b: Vec3): number => len3(sub3(a, b));

const TARGETS: readonly Vec3[] = [[0.1, -0.3, 0.2], [0.3, 0.2, 0.1], [-0.2, 0.1, -0.25], [0, 0.5, 0], [0, -0.2, 0]];

describe('reachFor', () => {
  it.each([[0, [0, 0, 0]], [70, [0, 0, 0]], [40, [0.02, -0.03, 0.05]]] as const)('brings the end of an arm bent by %d to every target in reach', (now, hand) => {
    for (const target of TARGETS) {
      const bones = arm(now, hand);
      expect(distance(after(bones, reachFor(bones, target, WHOLE)).end, target)).toBeLessThan(1e-9);
    }
  });

  it('leaves an elbow nearly straight when the end is a hand bent back at the wrist', () => {
    const bones = arm(3, [0, -0.03, -0.05]);
    const way = add3(bones.toMiddle, bones.toEnd);
    const nearer = scale3(way, 0.999);
    const { lower, upper } = reachFor(bones, nearer, WHOLE);
    expect(distance(after(bones, { lower, upper }).end, nearer)).toBeLessThan(1e-9);
    const bent = angleBetween(rotateVec3(upper, bones.toMiddle), rotateVec3(lower, [0, -1, 0]));
    expect(bent, 'the elbow turns less than a degree or two').toBeLessThan(3);
  });

  it('reaches as far as a straight elbow gets, and the last millimetres are not worth a bend', () => {
    const hand: Vec3 = [0, -0.03, -0.05];
    const straight = arm(0, hand);
    expect(easyReach(straight)).toBeCloseTo(len3(add3(straight.toMiddle, straight.toEnd)), 12);
    expect(farthestReach(straight) - easyReach(straight)).toBeGreaterThan(0);
    expect(easyReach(arm(60, hand))).toBe(farthestReach(arm(60, hand)));
  });

  it('turns the hinge with the upper bone, so the limb bends about it and never sideways', () => {
    for (const target of TARGETS) {
      const bones = arm(40);
      const turn = reachFor(bones, target, WHOLE);
      const { middle, end } = after(bones, turn);
      const hinge = rotateVec3(turn.upper, bones.hinge);
      expect(angleBetween(hinge, middle)).toBeCloseTo(90, 6);
      expect(angleBetween(hinge, sub3(end, middle))).toBeCloseTo(90, 6);
    }
  });

  it('stretches the limb straight toward a target out of reach', () => {
    const bones = arm(40);
    const { middle, end } = after(bones, reachFor(bones, [2, 1, 0], WHOLE));
    expect(len3(end)).toBeCloseTo(farthestReach(bones), 9);
    expect(farthestReach(bones)).toBeCloseTo(0.55, 9);
    expect(angleBetween(end, [2, 1, 0])).toBeLessThan(1e-6);
    expect(angleBetween(middle, end)).toBeLessThan(1e-4);
  });

  it('folds the limb as far as it goes for a target on its start, and leaves the direction as it is', () => {
    const bones = arm(40);
    const { end } = after(bones, reachFor(bones, [0, 0, 0], WHOLE));
    expect(len3(end)).toBeCloseTo(closestReach(bones), 9);
    expect(angleBetween(end, add3(bones.toMiddle, bones.toEnd))).toBeLessThan(1e-4);
  });

  it('goes round by 10 degrees at most for a target nearer than the limb can fold', () => {
    const bones = arm(150);
    const before = add3(bones.toMiddle, bones.toEnd);
    const { end } = after(bones, reachFor(bones, [0.02, 0.02, -0.02], WHOLE));
    expect(angleBetween(before, end)).toBeCloseTo(10, 6);
  });

  it('does no more than its limit and its share', () => {
    const bones = arm(0);
    const { middle, end } = after(bones, reachFor(bones, [0, -0.1, 0], { limit: 12, share: 0.5 }));
    expect(angleBetween(middle, sub3(end, middle))).toBeCloseTo(6, 6);
  });
});

describe('reachFromHinge', () => {
  it('points the lower bone at the target and only rolls the upper one', () => {
    for (const target of TARGETS.slice(0, 3)) {
      const bones = arm(40);
      const { middle, end } = after(bones, reachFromHinge(bones, target, WHOLE));
      expect(distance(middle, bones.toMiddle)).toBeLessThan(1e-9);
      expect(angleBetween(sub3(end, middle), sub3(target, middle))).toBeLessThan(1e-4);
    }
  });

  it('stays as it is for a target on the hinge', () => {
    const bones = arm(40);
    expect(after(bones, reachFromHinge(bones, bones.toMiddle, WHOLE)).end).toEqual(add3(bones.toMiddle, bones.toEnd));
  });
});

describe('angleAround', () => {
  it('goes outward to the opposite side, whatever the last digit says', () => {
    const [down, front]: [Vec3, Vec3] = [[0, -1, 0], [0, 0, 1]];
    for (const dust of [-1e-12, 0, 1e-12]) {
      expect(angleAround(down, front, [dust, 0, -1], 1)).toBeCloseTo(180, 9);
      expect(angleAround(down, front, [dust, 0, -1], -1)).toBeCloseTo(-180, 9);
    }
    expect(angleAround(down, front, [-1, 0, 0], -1)).toBeCloseTo(90, 9);
  });
});
