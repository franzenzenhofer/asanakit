import { describe, expect, test } from 'vitest';
import { MUSCLES } from '../../anatomy/muscles.js';
import type { BoneId, Skeleton } from '../../core/types.js';
import { dot3, len3, lerp3, scale3, sub3, type Vec3 } from '../../core/vec3.js';
import { parsePose } from '../../format/index.js';
import { MUSCLE_IDS, type MuscleId } from '../../format/vocabulary.js';
import { solvePose } from '../../solve.js';
import { type Strip, stripsOf } from './muscle-strips.js';
import { facingPart, onRing, type Ring } from './skin-rings.js';

const figure = (text: string): Skeleton =>
  solvePose(parsePose(`asanakit: 4\nkind: pose\nid: sample\nname: Sample\nfigure: { ${text} }\n`));

const stripOn = (skeleton: Skeleton, muscle: MuscleId, on: Strip['on']): Strip => {
  const strip = stripsOf(MUSCLES[muscle], skeleton).find((one) => one.on === on);
  if (strip === undefined) throw new Error(`No ${muscle} on ${on}`);
  return strip;
};

/** The middle of a strip at a share of its way, on the skin. */
const skinAt = ({ rungAt }: Strip, share: number): Vec3 => {
  const { ring, middle } = rungAt(share);
  return onRing(ring, middle);
};

/** From the middle of the body to the skin there. */
const outwardAt = (strip: Strip, share: number): Vec3 => sub3(skinAt(strip, share), strip.rungAt(share).ring.centre);

describe('a muscle turns with the figure', () => {
  test.each([0, 90, 180, 270])('turned by %d degrees the quadriceps is on the front and the outside of both thighs and the hamstrings behind', (yaw) => {
    const skeleton = figure(`root: { yaw: ${yaw} }`);
    const turn = (yaw * Math.PI) / 180;
    const facing: Vec3 = [Math.sin(turn), 0, Math.cos(turn)];
    for (const bone of ['thighL', 'thighR'] as const) {
      const quadriceps = stripOn(skeleton, 'quadriceps', bone);
      expect(dot3(outwardAt(quadriceps, 0.5), facing)).toBeGreaterThan(0.01);
      // The line down the front of the thigh lies on it, as far down as it is wide.
      expect(Math.abs(quadriceps.rungAt(0.5).middle)).toBeLessThan(quadriceps.rungAt(0.5).full);
      expect(dot3(outwardAt(stripOn(skeleton, 'hamstrings', bone), 0.5), facing)).toBeLessThan(-0.03);
    }
  });

  test('with the thigh raised forward the quadriceps is on top and the hamstrings are below', () => {
    const skeleton = figure('joints: { thighL: 90 }');
    expect(outwardAt(stripOn(skeleton, 'quadriceps', 'thighL'), 0.5)[1]).toBeGreaterThan(0.01);
    expect(outwardAt(stripOn(skeleton, 'hamstrings', 'thighL'), 0.5)[1]).toBeLessThan(-0.03);
  });

  test('a twist of the chest takes the chest muscles along', () => {
    const front = (skeleton: Skeleton, axis: 0 | 2): number[] => stripsOf(MUSCLES.pectoralis, skeleton).map((strip) => outwardAt(strip, 0.8)[axis]);
    for (const reach of front(figure(''), 2)) expect(reach).toBeGreaterThan(0.02);
    // Turned to its left, the chest faces +x.
    const [one = 0, other = 0] = front(figure('joints: { spine: { twist: 90 } }'), 0);
    expect(one + other).toBeGreaterThan(0.04);
  });
});

describe('from where to where a muscle runs in a standing figure', () => {
  const standing = figure('');
  const { bones, landmarks } = standing;
  const leftOnly = (id: MuscleId): Strip[] => stripsOf(MUSCLES[id], standing).filter((strip) => skinAt(strip, 0.5)[0] > 0.001);
  const all = (id: MuscleId): Strip[] => stripsOf(MUSCLES[id], standing);
  const span = (strips: readonly Strip[], axis: 0 | 1): { from: number; to: number } => {
    const places = strips.flatMap((strip) => [0, 0.25, 0.5, 0.75, 1].map((share) => skinAt(strip, share)[axis]));
    return { from: Math.min(...places), to: Math.max(...places) };
  };
  /** A height on the pelvis: 0 between the hip joints, 1 at the waist. */
  const onPelvis = (t: number): number => lerp3(bones.pelvis.start, bones.pelvis.end, t)[1];

  test('the straight belly muscle reaches from the ribs down to the pubic bone, between the hip joints', () => {
    const { from, to } = span(all('rectusAbdominis'), 1);
    expect(from).toBeLessThan(onPelvis(0.35));
    expect(from).toBeGreaterThan(onPelvis(-0.2));
    expect(to).toBeGreaterThan(landmarks.waist[1] + bones.spine.length);
  });

  test('the hip flexors begin at the front of the pelvis and end high on the thigh, in front of the bone', () => {
    const { from, to } = span(all('hipFlexors'), 1);
    expect(to).toBeGreaterThan(onPelvis(0.5));
    expect(from).toBeLessThan(bones.thighL.start[1]);
    expect(from).toBeGreaterThan(lerp3(bones.thighL.start, bones.thighL.end, 0.25)[1]);
    const [x, , z] = outwardAt(stripOn(standing, 'hipFlexors', 'thighL'), 1);
    expect(Math.abs(x)).toBeLessThan(0.3 * z);
  });

  test('the rotator cuff lies on the shoulder blade: behind the ribs, below the shoulder', () => {
    const [cuff] = leftOnly('rotatorCuff') as [Strip];
    expect(skinAt(cuff, 0)[1]).toBeLessThan(landmarks.shoulderL[1]);
    expect(skinAt(cuff, 0.5)[0]).toBeLessThan(landmarks.shoulderL[0]);
    for (const share of [0, 0.5, 1]) expect(outwardAt(cuff, share)[2]).toBeLessThan(0);
  });

  test('the spinal erectors begin at the sacrum', () => {
    expect(span(all('erectorSpinae'), 1).from).toBeLessThan(onPelvis(0.4));
  });

  test('the trapezius reaches from the lower ribs to the skull', () => {
    const { from, to } = span(all('trapezius'), 1);
    expect(from).toBeLessThan(lerp3(bones.thorax.start, bones.thorax.end, 0.4)[1]);
    expect(from).toBeGreaterThan(bones.spine.start[1]);
    expect(to).toBeCloseTo(bones.head.start[1], 2);
  });

  test('the lats begin at the iliac crest and spread toward the armpits', () => {
    const [lat] = leftOnly('latissimus') as [Strip];
    expect(skinAt(lat, 0)[1]).toBeLessThan(onPelvis(0.85));
    expect(skinAt(lat, 1)[0]).toBeGreaterThan(skinAt(lat, 0.3)[0]);
  });

  test('the deltoid is on the outside of the shoulder and ends before the middle of the upper arm', () => {
    const deltoid = stripOn(standing, 'deltoid', 'upperArmL');
    expect(outwardAt(deltoid, 0.5)[0]).toBeGreaterThan(0.02);
    expect(deltoid.span[1]).toBeLessThan(0.5);
  });

  test('the glutes lie on the back of the pelvis and go on over the hip joint to the thigh', () => {
    expect(outwardAt(stripOn(standing, 'gluteus', 'torso'), 0.5)[2]).toBeLessThan(0);
    const { span: [from, to] } = stripOn(standing, 'gluteus', 'thighL');
    expect(from).toBe(0);
    expect(to).toBeGreaterThan(0.1);
  });

  test('the serratus lies on the side of the ribs, farther out than the chest muscle', () => {
    expect(span(leftOnly('serratus'), 0).to).toBeGreaterThan(span(leftOnly('pectoralis'), 0).to);
  });
});

describe('a muscle that runs over a joint goes with both sides of it', () => {
  /** From the middle of a ring to the skin there, as a direction. */
  const wayAt = (strip: Strip, share: number): Vec3 => {
    const way = outwardAt(strip, share);
    return scale3(way, 1 / len3(way));
  };

  test.each([0, 60, 90, 120])('turned by %d degrees about its own length, a raised arm leaves the top of the deltoid at the shoulder and takes its end along', (twist) => {
    const arm = (turn: number): Strip => stripOn(figure(`joints: { upperArmL: { abduct: 90, twist: ${turn} } }`), 'deltoid', 'upperArmL');
    expect(wayAt(arm(twist), 0)[1]).toBeGreaterThan(0.98);
    expect(dot3(wayAt(arm(twist), 1), wayAt(arm(0), 1))).toBeCloseTo(Math.cos((twist * Math.PI) / 180), 6);
  });

  test('the deltoid is a cap: at the shoulder it reaches round to the front and to the back, and toward its end it gets narrow', () => {
    const { rungAt } = stripOn(figure(''), 'deltoid', 'upperArmL');
    expect(rungAt(0.3).half).toBeGreaterThan((100 * Math.PI) / 180);
    expect(rungAt(0.85).half).toBeLessThan(0.6 * rungAt(0.3).half);
  });

  test.each([0, 45, 90, 130])('with the hip bent by %d degrees the gluteus runs over the whole seat, from the sacrum to the thigh', (flex) => {
    const skeleton = figure(`joints: { thighL: ${flex} }`);
    const [onTrunk, onThigh] = [stripOn(skeleton, 'gluteus', 'torso'), stripOn(skeleton, 'gluteus', 'thighL')];
    expect(onTrunk.share[1]).toBe(onThigh.share[0]);
    expect([onTrunk.share[0], onThigh.share[1]]).toEqual([0, 1]);
    const places = Array.from({ length: 101 }, (_, i) => skinAt(onThigh, i / 100));
    expect(Math.max(...places.slice(1).map((place, i) => len3(sub3(place, places[i] as Vec3))))).toBeLessThan(0.02);
    // The place of the seat that is farthest from the belly and from the knee.
    const [hip, half] = [skeleton.bones.thighL.start, ((flex / 2) * Math.PI) / 180];
    const seat: Vec3 = [hip[0], hip[1] - 0.042 * Math.sin(half), hip[2] - 0.042 * Math.cos(half)];
    expect(Math.min(...places.map((place) => len3(sub3(place, seat))))).toBeLessThan(0.025);
  });

  /** The farthest that one of the two edges of a muscle goes from one hundredth of its way to the next. */
  const longestStep = ({ rungAt }: Strip): number => Math.max(...[-1, 1].flatMap((side) => {
    const edge = Array.from({ length: 101 }, (_, i) => rungAt(i / 100)).map(({ ring, middle, full }) => onRing(ring, middle + side * full));
    return edge.slice(1).map((place, i) => len3(sub3(place, edge[i] as Vec3)));
  }));

  test.each([60, 90, 120])('with the hip bent by %d degrees the edges of the gluteus have no step where it comes to the seat', (flex) => {
    expect(longestStep(stripOn(figure(`joints: { thighL: ${flex} }`), 'gluteus', 'thighL'))).toBeLessThan(0.03);
  });

  test('a leg that is taken back and turned out leaves the gluteus at the trunk as it is, and takes its end along', () => {
    const [straight, turned] = [0, 45].map((twist) => stripOn(figure(`joints: { thighL: { flex: -20, twist: ${twist} } }`), 'gluteus', 'thighL')) as [Strip, Strip];
    const begin = straight.share[0];
    expect(len3(sub3(skinAt(turned, begin), skinAt(straight, begin)))).toBeLessThan(1e-9);
    expect(dot3(wayAt(turned, 1), wayAt(straight, 1))).toBeCloseTo(Math.cos(Math.PI / 4), 6);
  });

  test('the hip flexors pass the groin as wide as they are, and come to the thigh where they leave the trunk', () => {
    const [onTrunk, onThigh] = (['torso', 'thighL'] as const).map((on) => stripOn(figure(''), 'hipFlexors', on)) as [Strip, Strip];
    for (const rung of [onTrunk.rungAt(1), onThigh.rungAt(0), onTrunk.rungAt(1 + Number.EPSILON), onThigh.rungAt(-Number.EPSILON)]) expect(rung.half).toBe(rung.full);
    expect([onTrunk.rungAt(0).half, onThigh.rungAt(1).half]).toEqual([0, 0]);
    expect(len3(sub3(skinAt(onTrunk, 1), skinAt(onThigh, 0)))).toBeLessThan(0.02);
  });

  test('toward the knee the quadriceps reaches round to the inside of the thigh', () => {
    const { rungAt } = stripOn(figure(''), 'quadriceps', 'thighL');
    const { middle, full } = rungAt(0.92);
    expect(middle - full).toBeLessThan((-45 * Math.PI) / 180);
    expect(middle + full).toBeGreaterThan((80 * Math.PI) / 180);
  });
});

test('a muscle gets wide over the share of its way that its rounds say, and narrow again', () => {
  const { rungAt } = stripOn(figure(''), 'quadriceps', 'thighL');
  const [start, end] = MUSCLES.quadriceps.rounds;
  const shareOfFull = (share: number): number => rungAt(share).half / rungAt(share).full;
  expect(shareOfFull(0)).toBeCloseTo(0, 6);
  expect(shareOfFull(start / 2)).toBeCloseTo(Math.sqrt(0.75), 6);
  expect(shareOfFull(start + 0.01)).toBe(1);
  expect(shareOfFull(1 - end - 0.01)).toBe(1);
  expect(shareOfFull(1 - end / 2)).toBeCloseTo(Math.sqrt(0.75), 6);
});

test('a muscle over several bones of the trunk is one strip, so it has no gap at a joint however deep the bend', () => {
  const skeleton = figure('joints: { spine: 70, neck: 60 }');
  for (const id of ['erectorSpinae', 'latissimus', 'trapezius'] as const) {
    const strips = stripsOf(MUSCLES[id], skeleton);
    expect(strips.map(({ on }) => on), id).toEqual(['torso', 'torso']);
    for (const strip of strips) {
      const steps = Array.from({ length: 100 }, (_, i) => Math.hypot(...sub3(skinAt(strip, (i + 1) / 100), skinAt(strip, i / 100))));
      expect(Math.max(...steps), id).toBeLessThan(0.02);
    }
  }
});

test('a limb muscle lies on both limbs, a trunk muscle in a pair, or once in the middle', () => {
  const skeleton = figure('');
  const parts = (id: MuscleId): (BoneId | 'torso')[] => stripsOf(MUSCLES[id], skeleton).map(({ on }) => on);
  expect(parts('quadriceps')).toEqual(['thighL', 'thighR']);
  expect(parts('pectoralis')).toEqual(['torso', 'torso']);
  expect(parts('rectusAbdominis')).toEqual(['torso']);
  expect(parts('hipFlexors')).toEqual(['torso', 'thighL', 'torso', 'thighR']);
});

test('with a side it lies there only: on the limb of that side, or beside the middle of the trunk', () => {
  const skeleton = figure('');
  expect(stripsOf(MUSCLES.hipFlexors, skeleton, 'left').map(({ on }) => on)).toEqual(['torso', 'thighL']);
  expect(stripsOf(MUSCLES.hipFlexors, skeleton, 'right').map(({ on }) => on)).toEqual(['torso', 'thighR']);
  for (const id of MUSCLE_IDS.filter((muscle) => muscle !== 'rectusAbdominis')) {
    for (const strip of stripsOf(MUSCLES[id], skeleton, 'left')) expect(skinAt(strip, 0.5)[0], id).toBeGreaterThan(0);
    for (const strip of stripsOf(MUSCLES[id], skeleton, 'right')) expect(skinAt(strip, 0.5)[0], id).toBeLessThan(0);
  }
});

test.each([-Number.EPSILON, 1 + Number.EPSILON])('a share that is computed a little beyond the end, %d, is the end', (share) => {
  expect(stripOn(figure(''), 'quadriceps', 'thighL').rungAt(share).width).toBe(0);
});

test('a strip is full in the middle and narrows to nothing at both ends', () => {
  const piece = { bone: 'thigh', t0: 0, t1: 1, lateral: 0, sagittal: 0.03, width: 0.06 } as const;
  const [{ rungAt }] = stripsOf({ ...MUSCLES.adductors, pieces: [piece] }, figure('')) as [Strip, ...Strip[]];
  expect([0, 1].map((share) => rungAt(share).half)).toEqual([0, 0]);
  expect(rungAt(0.5).width).toBeCloseTo(piece.width, 12);
});

test('the deltoid begins on top of the shoulder as wide as it is, and only its end is round', () => {
  const { rungAt } = stripOn(figure(''), 'deltoid', 'upperArmL');
  expect(rungAt(0).half).toBe(rungAt(0).full);
  expect(rungAt(1).half).toBe(0);
});

const POSTURE = `root: { yaw: 20, roll: 10 }, joints: { spine: { twist: 30, abduct: 10, flex: 20 },
  thighL: { flex: 80, abduct: 30, twist: 25 }, shinL: 60, upperArmR: { flex: 40, abduct: 70, twist: -15 }, forearmR: 50 },
  aim: { shinR: { azimuth: 30, elevation: -60 } }`;
/** The same posture in a mirror: sides swapped, and turned, tilted and aimed the other way. */
const IN_THE_MIRROR = `root: { yaw: -20, roll: -10 }, joints: { spine: { twist: -30, abduct: -10, flex: 20 },
  thighR: { flex: 80, abduct: 30, twist: 25 }, shinR: 60, upperArmL: { flex: 40, abduct: 70, twist: -15 }, forearmL: 50 },
  aim: { shinL: { azimuth: -30, elevation: -60 } }`;

const swapSide = (part: string): string => part.replace(/[LR]$/, (side) => (side === 'L' ? 'R' : 'L'));

test.each(MUSCLE_IDS)('left and right are mirror images: %s', (id) => {
  const places = (text: string, nameOf: (part: string) => string, sign: 1 | -1): string[] =>
    stripsOf(MUSCLES[id], figure(text)).map((strip) => {
      const points = [0.1, 0.5, 0.9].map((share) => skinAt(strip, share)).map(([x, y, z]) => [sign * x, y, z]);
      return `${nameOf(strip.on)}: ${points.map((p) => p.map((v) => (v + 1).toFixed(7)).join(' ')).join(', ')}`;
    }).sort();
  expect(places(IN_THE_MIRROR, (part) => part, 1)).toEqual(places(POSTURE, swapSide, -1));
});

test('several pieces on one bone of a limb are one strip, which passes each of them where the table has it', () => {
  const lie = { bone: 'thigh', lateral: 0, sagittal: 0.03 } as const;
  const [strip, ...others] = stripsOf({
    ...MUSCLES.adductors, pieces: [{ ...lie, t0: 0, t1: 0.5, width: 0.06 }, { ...lie, t0: 0.5, t1: 1, width: 0.02, atEnd: { lateral: 0.03, sagittal: 0, width: 0.04 } }],
  }, figure(''), 'left') as [Strip, ...Strip[]];
  expect(others).toEqual([]);
  expect(strip.span).toEqual([0, 1]);
  // Down to 0.02 in its middle, and wider and outside toward its end.
  const fullAt = (share: number): number => strip.rungAt(share).full * len3(strip.rungAt(share).ring.left) * 2;
  expect([0, 0.25, 0.5, 1].map(fullAt).map((width) => Number(width.toFixed(6)))).toEqual([0.06, 0.04, 0.02, 0.04]);
  expect([0.5, 1].map((share) => strip.rungAt(share).middle)).toEqual([0, Math.PI / 2]);
});

test('a figure of half the size has muscles of half the size', () => {
  const [full, half] = [figure(''), figure('root: { scale: 0.5 }')].map((s) => stripOn(s, 'quadriceps', 'thighL')) as [Strip, Strip];
  expect(half.length).toBeCloseTo(full.length / 2, 12);
  expect(half.rungAt(0.5).width).toBeCloseTo(full.rungAt(0.5).width / 2, 12);
  expect(half.rungAt(0.5).half).toBeCloseTo(full.rungAt(0.5).half, 12);
});

test.each(['', 'joints: { thighL: 90 }', 'joints: { thighL: 125 }'])('which piece of the glutes a place lies on is not decided by the last bit of its share: %s', (text) => {
  const { share: [, border], rungAt } = stripOn(figure(text), 'gluteus', 'torso');
  // The skin of the thigh leans, that of the joint does not.
  const [before, after] = [border - 1e-12, border + 1e-12].map((share) => rungAt(share).ring.lean) as [Vec3, Vec3];
  expect(len3(after)).toBeGreaterThan(0);
  expect(len3(sub3(before, after))).toBeLessThan(1e-9);
});

describe('the part of a ring that faces the camera', () => {
  const ring: Ring = { centre: [0, 0, 0], left: [0.05, 0, 0], front: [0, 0, 0.05], lean: [0, 0, 0] };

  test('is the half on its side', () => {
    expect(facingPart(ring, [0, 0, 1])).toEqual({ middle: 0, half: Math.PI / 2 });
    expect(facingPart(ring, [1, 0, 0]).middle).toBeCloseTo(Math.PI / 2, 12);
  });

  test('is the whole ring where a limb gets thinner toward the camera, and nothing where it gets thicker', () => {
    const cone = { ...ring, lean: [0, 0.005, 0] as const };
    expect(facingPart(cone, [0, 1, 0]).half).toBe(Math.PI);
    expect(facingPart(cone, [0, -1, 0]).half).toBe(0);
  });
});
