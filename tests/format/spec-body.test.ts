/**
 * The numbers of the body in docs/spec/format-v4.md: the shapes of section 8 are those of the engine, and the examples of section 4 are what the
 * solver gives. Each number is read from the spec, and none is typed here.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { bodyPieces, bodyPoint, type BoneId, type LandmarkId, LIMB_RADII, parsePose, type Skeleton, solvePose, type Vec3 } from '@franzenzenhofer/asanakit-engine';

const SPEC = readFileSync(new URL('../../docs/spec/format-v4.md', import.meta.url), 'utf8');

/** The rows of the tables below a heading, without the heads of the tables. */
const rowsBelow = (heading: string): string[][] => {
  const after = SPEC.split(`\n${heading}\n`)[1];
  if (after === undefined) throw new Error(`The spec has no heading ${heading}`);
  const lines = (after.split(/\n#+ /)[0] ?? '').split('\n');
  const isBody = (i: number): boolean => lines[i]?.startsWith('|') === true && !lines[i]?.startsWith('|---') && !lines[i + 1]?.startsWith('|---');
  return lines.filter((_, i) => isBody(i)).map((line) => line.split('|').slice(1, -1).map((cell) => cell.trim()));
};

const numbersIn = (text: string): number[] => [...text.matchAll(/-?\d+(?:\.\d+)?/g)].map(([number]) => Number(number));

const solved = (figure: string): Skeleton => solvePose(parsePose(`asanakit: 4\nkind: pose\nid: example\nname: Example\nfigure: ${figure}\n`, 'example.pose.yaml'));

const minus = (a: Vec3, b: Vec3): number[] => a.map((value, i) => value - (b[i] ?? NaN));

const expectNumbers = (found: readonly number[], wanted: readonly number[], digits: number, name: string): void => {
  expect(found.length, name).toBe(wanted.length);
  found.forEach((value, i) => expect(value, `${name}, number ${i + 1}`).toBeCloseTo(wanted[i] ?? NaN, digits));
};

describe('the shapes of section 8', () => {
  const rest = solved('{}');
  const shapesOn = (bone: BoneId) => bodyPieces(rest).filter((piece) => piece.bone === bone).map(({ ellipsoids }) => ellipsoids);
  type Shape = ReturnType<typeof shapesOn>[number][number];
  const shape = (bone: BoneId, piece: number, at: number): Shape => {
    const found = shapesOn(bone)[piece]?.[at];
    if (found === undefined) throw new Error(`${bone} has no such shape`);
    return found;
  };
  /** In the order in which the spec says them: how wide, how deep and how high. */
  const size = ({ radii }: Shape): number[] => [radii.side, radii.front, radii.up];
  const below = (bone: BoneId, { centre, radii }: Shape): number => rest.bones[bone].start[1] - centre[1] + radii.up;
  const radiusAt = (bone: BoneId, end: 'start' | 'end'): number => LIMB_RADII[bone]?.[end] ?? NaN;

  const [ribs, shoulders, fingers] = [shape('thorax', 0, 0), shape('neck', 0, 0), shape('handL', 1, 1)];
  const SHAPES: Readonly<Record<string, readonly number[]>> = {
    hipCenter: [radiusAt('thighL', 'start'), ...size(shape('pelvis', 0, 0))],
    hipJoint: [radiusAt('thighL', 'start')],
    waist: size(shape('spine', 0, 0)),
    chest: [...size(ribs), ...size(shoulders)],
    neckBase: [],
    shoulder: [radiusAt('upperArmL', 'start')],
    headCenter: size(shape('head', 0, 0)),
    headTop: [],
    'elbow, wrist, knee': [radiusAt('upperArmL', 'end'), radiusAt('forearmL', 'end'), radiusAt('thighL', 'end')],
    handTip: [...size(fingers), ...minus(fingers.centre, rest.bones.handL.start)],
    ankle: [radiusAt('shinL', 'end'), below('footL', shape('footL', 0, 1))],
    toe: [below('footL', shape('footL', 1, 0))],
  };
  const rows = rowsBelow('## 8. What must be true of a figure');

  test('are in the spec, one row for each landmark', () => {
    expect(rows.map(([landmark]) => landmark)).toEqual(Object.keys(SHAPES));
  });

  test.each(Object.entries(SHAPES))('%s has the numbers of the engine', (landmark, wanted) => {
    const [, , words = ''] = rows.find(([name]) => name === landmark) ?? [];
    expectNumbers(numbersIn(words), wanted, 12, landmark);
  });
});

describe('the examples of section 4', () => {
  /** The rows of an example that name a landmark and nothing else, with their numbers. */
  const landmarksBelow = (heading: string, { landmarks }: Skeleton): (readonly [LandmarkId, number[]])[] =>
    rowsBelow(heading).filter(([name = '']) => name in landmarks).map(([name, ...cells]) => [name as LandmarkId, numbersIn(cells.join(' '))]);

  test('4.1, joints', () => {
    const figure = solved('{ grounded: false, joints: { upperArmL: { flex: 30, abduct: 40, twist: 50 }, forearmL: 90 } }');
    const rows = landmarksBelow('### 4.1 Joints', figure);
    expect(rows).toHaveLength(4);
    for (const [name, numbers] of rows) expectNumbers(numbers, figure.landmarks[name], 6, name);
  });

  test('4.2, aimed bones', () => {
    const aimed = (twist: number, yaw: number): Skeleton =>
      solved(`{ grounded: false, root: { yaw: ${yaw} }, aim: { upperArmL: { azimuth: 30, elevation: -20, twist: ${twist} } }, joints: { forearmL: 90 } }`);
    const { start, end } = aimed(0, 0).bones.upperArmL;
    const t = minus(end, start).map((value, _, way) => value / Math.hypot(...way)) as unknown as Vec3;
    const a: Vec3 = [1, 0, -(2 / 3) * t[0]];
    const wanted: Readonly<Record<string, readonly number[]>> = {
      '`t`': t,
      '`a`': a,
      '`h`': minus(bodyPoint(aimed(0, 0).bones.upperArmL, [1, 0, 0], 1), start),
      elbowL: aimed(10, 0).landmarks.elbowL,
      wristL: aimed(10, 0).landmarks.wristL,
      handTipL: aimed(10, 0).landmarks.handTipL,
      'wristL with `twist: 0`': aimed(0, 0).landmarks.wristL,
      'wristL with `root: { yaw: 90 }`': aimed(10, 90).landmarks.wristL,
    };
    const rows = rowsBelow('### 4.2 Aimed bones').filter((cells) => cells.length === 4 && !(cells[1] ?? '').startsWith('['));
    expect(rows.map(([name]) => name)).toEqual(Object.keys(wanted));
    for (const [name = '', ...cells] of rows) expectNumbers(numbersIn(cells.join(' ')), wanted[name] ?? [], 6, name);
    expect(Number(/`a \. t` is (-?[\d.]+\d)/.exec(SPEC)?.[1])).toBeCloseTo(a[0] * t[0] + a[1] * t[1] + a[2] * t[2], 6);
  });

  test('4.3, grounding', () => {
    const kneeling = (grounded: 'true' | 'false'): Skeleton =>
      solved(`{ grounded: ${grounded}, root: { pitch: 90, position: [0, 0.3, 0.2] }, joints: { thighL: 90, thighR: 90, shinL: 90, shinR: 90 } }`);
    const [free, down] = [kneeling('false'), kneeling('true')];
    const rows = landmarksBelow('### 4.3 Grounding', free);
    expect(rows).toHaveLength(4);
    for (const [name, numbers] of rows) expectNumbers(numbers, [...free.landmarks[name], ...down.landmarks[name]], 6, name);
    expect(Number(/lowest point is the toe at (-?[\d.]+\d)/.exec(SPEC)?.[1])).toBeCloseTo(free.landmarks.toeL[1], 6);
  });
});
