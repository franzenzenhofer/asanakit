import { describe, expect, test } from 'vitest';
import type { BoneId } from '../core/types.js';
import { type BoneLine, type Gap, gapsOf, type Pen } from './gaps.js';

const PEN: Pen = { width: 10, gap: 5, drawn: 10, ends: 'round' };
/** Nearer to the camera than the arms by ten times the width of a line. */
const NEAR = [100, 100] as const;
const FAR = [0, 0] as const;

type Bone = readonly [BoneId, BoneLine];

/** An arm that is one level line from 0 to 300: the upper arm, the forearm from 130 on and the hand from 260 on. */
const ARM: readonly Bone[] = [
  ['upperArmL', { from: [0, 0], to: [130, 0], depths: FAR }],
  ['forearmL', { from: [130, 0], to: [260, 0], depths: FAR }],
  ['handL', { from: [260, 0], to: [300, 0], depths: FAR }],
];
const gapsWith = (...others: Bone[]): ReadonlyMap<BoneId, readonly Gap[]> => gapsOf(new Map([...ARM, ...others]), PEN);

/** Where the gaps are, without the slants of their ends. */
const placesOf = (gaps: ReadonlyMap<BoneId, readonly Gap[]>): ReadonlyMap<BoneId, readonly (readonly number[])[]> =>
  new Map([...gaps].map(([bone, all]) => [bone, all.map(([from, to]) => [from, to])]));

/** A straight shin across the arm at `x`, leaning by `lean` for every unit down. */
const shinAt = (x: number, lean = 0): Bone =>
  ['shinR', { from: [x - 100 * lean, -100], to: [x + 100 * lean, 100], depths: NEAR }];

describe('where one line runs in front of another', () => {
  test('the one behind has a gap round the crossing: half the line in front, the paper and its own round end', () => {
    expect(placesOf(gapsWith(shinAt(60)))).toEqual(new Map([['upperArmL', [[45, 75]]]]));
  });

  test('the one in front has none, whichever of the two is in front', () => {
    const [bone, line] = shinAt(60);
    expect([...gapsWith([bone, { ...line, depths: [-100, -100] }]).keys()]).toEqual(['shinR']);
  });

  test('the depth counts at the crossing and not at the middle of the bones', () => {
    const [bone, line] = shinAt(60);
    // Its middle is behind the arm, and it crosses with its upper end, which is in front.
    const crossing: BoneLine = { ...line, from: [60, -30], to: [60, 170], depths: [100, -300] };
    expect([...gapsWith([bone, crossing]).keys()]).toEqual(['upperArmL']);
  });

  test('at a slant the gap is longer, so the paper beside the line in front is as wide', () => {
    const [from, to] = gapsWith(shinAt(60, 0.5)).get('upperArmL')?.[0] as Gap;
    expect((from + to) / 2).toBeCloseTo(60, 9);
    expect(to - from).toBeCloseTo(30 / Math.cos(Math.atan(0.5)), 9);
  });

  test('a pen that cuts its ends needs no room for round ones, and cuts them along the line in front', () => {
    const [[from, to, slants]] = gapsOf(new Map([...ARM, shinAt(60, 0.5)]), { ...PEN, ends: 'cut' }).get('upperArmL') as [Gap];
    expect(to - from).toBeCloseTo(20 / Math.cos(Math.atan(0.5)), 9);
    // The shin goes half a unit along the arm for every unit down, and down is right of a way from left to right.
    expect(slants).toEqual([0.5, 0.5]);
    const [[, , mirrored]] = gapsOf(new Map([...ARM, shinAt(60, -0.5)]), { ...PEN, ends: 'cut' }).get('upperArmL') as [Gap];
    expect(mirrored).toEqual([-0.5, -0.5]);
  });

  test('where two gaps are one, each of its ends follows the line beside it', () => {
    const [[, , slants]] = gapsOf(new Map([...ARM, shinAt(60), ['shinL', shinAt(75, 0.1)[1]]]), PEN).get('upperArmL') as [Gap];
    expect(slants[0]).toBeCloseTo(0, 9);
    expect(slants[1]).toBeCloseTo(0.1, 9);
  });

  test('over a straight elbow the gap goes from one bone into the next', () => {
    expect(placesOf(gapsWith(shinAt(130)))).toEqual(new Map([['upperArmL', [[115, 130]]], ['forearmL', [[0, 15]]]]));
  });

  test('two gaps with only a crumb between them are one', () => {
    expect(placesOf(gapsWith(shinAt(60), ['shinL', shinAt(80)[1]]))).toEqual(new Map([['upperArmL', [[45, 95]]]]));
  });
});

describe('the line behind stays whole', () => {
  test('at a small angle, where the gap would be long', () => {
    expect(gapsWith(shinAt(60, 1.1)).size).toBe(1);
    expect(gapsWith(shinAt(60, 1.4)).size).toBe(0);
  });

  test('where three lines side by side would leave nothing of it', () => {
    expect(gapsWith(shinAt(50), ['shinL', shinAt(75)[1]], ['thighL', shinAt(100)[1]]).size).toBe(0);
  });

  test('where a crumb of less than four line widths would be left between two gaps, and the two together are too long', () => {
    expect(gapsWith(shinAt(35), ['shinL', shinAt(100)[1]]).size).toBe(0);
    expect(gapsWith(shinAt(35), ['shinL', shinAt(105)[1]]).get('upperArmL')).toHaveLength(2);
  });

  test('where it would have more than two gaps in one bone', () => {
    const long: Bone = ['thighL', { from: [0, 0], to: [400, 0], depths: FAR }];
    const over = (...places: number[]): number => gapsOf(new Map([long, ...places.map((x, i): Bone => [(['shinR', 'forearmR', 'upperArmL'] as const)[i] as BoneId, shinAt(x)[1]])]), PEN).get('thighL')?.length ?? 0;
    expect([over(60), over(60, 200), over(60, 200, 340)]).toEqual([1, 2, 0]);
  });

  test('where the two touch in space', () => {
    const [bone, line] = shinAt(60);
    expect(gapsWith([bone, { ...line, depths: [7, 7] }]).size).toBe(0);
    expect(gapsWith([bone, { ...line, depths: [9, 9] }]).size).toBe(1);
  });

  test('where the one in front ends on it, like a hand on a knee', () => {
    const [bone, line] = shinAt(60);
    expect(gapsWith([bone, { ...line, to: [60, 10] }]).size).toBe(0);
  });

  test('where the one in front turns back on it, so that a hair decides whether they cross', () => {
    const thigh = (end: number): Bone => ['thighR', { from: [60, -100], to: [60, end], depths: NEAR }];
    const shin = (start: number): Bone => ['shinR', { from: [60, start], to: [90, -100], depths: NEAR }];
    for (const knee of [-0.001, 0.001]) expect(gapsWith(thigh(knee), shin(knee)).size).toBe(0);
  });

  test('beside its own tip, where a crumb would be left', () => {
    expect(gapsWith(shinAt(285)).size).toBe(0);
  });

  test('where more than half of a bone would be gone, as of one that points at the camera', () => {
    const short = (length: number): ReadonlyMap<BoneId, readonly Gap[]> => gapsOf(new Map([
      ['upperArmL', { from: [0, 0], to: [130, 0], depths: FAR }],
      ['forearmL', { from: [130, 0], to: [130 + length, 0], depths: FAR }],
      ['handL', { from: [130 + length, 0], to: [300, 0], depths: FAR }],
      shinAt(150),
    ]), PEN);
    expect(short(50).size).toBe(0);
    expect([...short(70).keys()]).toEqual(['forearmL']);
  });

  test('beside a bend', () => {
    const bent: Bone = ['forearmL', { from: [130, 0], to: [130, 130], depths: FAR }];
    expect(gapsOf(new Map([ARM[0] as Bone, bent, shinAt(115)]), PEN).size).toBe(0);
  });

  test('at the joint of two bones of one limb, however sharp the bend and however far apart their other ends', () => {
    const folded = new Map<BoneId, BoneLine>([
      ['thighL', { from: [0, 0], to: [100, 0], depths: [0, 50] }],
      ['shinL', { from: [100, 0], to: [0, 5], depths: [50, 300] }],
    ]);
    expect(gapsOf(folded, PEN).size).toBe(0);
  });
});

describe('with another pen than that of the style, as in a very small picture', () => {
  const gapsAt = (drawn: number, ...others: Bone[]): ReadonlyMap<BoneId, readonly Gap[]> =>
    gapsOf(new Map([...ARM, ...others]), { ...PEN, drawn });

  test('the gap is where it was, and a thicker line takes more away beside it', () => {
    expect(placesOf(gapsAt(14, shinAt(60)))).toEqual(new Map([['upperArmL', [[41, 79]]]]));
    expect(placesOf(gapsAt(6, shinAt(60)))).toEqual(new Map([['upperArmL', [[49, 71]]]]));
  });

  test('the same bones have gaps, however thick it is, and no piece between them is lost', () => {
    const others = [shinAt(35), ['shinL', shinAt(105)[1]] as const];
    const own = gapsAt(10, ...others);
    expect(own.get('upperArmL')).toHaveLength(2);
    for (const drawn of [15, 25, 50, 100]) {
      const gaps = gapsAt(drawn, ...others);
      expect([...gaps.keys()], `${drawn}`).toEqual([...own.keys()]);
      const [first, second] = gaps.get('upperArmL') as [Gap, Gap];
      expect(first[0], `${drawn}`).toBeGreaterThan(0);
      expect(second[0], `${drawn}`).toBeGreaterThan(first[1]);
      expect(second[1], `${drawn}`).toBeLessThan(130);
    }
  });

  test('no gap opens and none closes that the pen of the style would not', () => {
    for (const drawn of [3, 30]) {
      expect(gapsAt(drawn, shinAt(60, 1.4)).size, `${drawn}`).toBe(0);
      expect(gapsAt(drawn, shinAt(60, 1.1)).size, `${drawn}`).toBe(1);
    }
  });
});
