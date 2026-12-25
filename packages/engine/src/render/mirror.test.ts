import { describe, expect, test } from 'vitest';
import { annotationSchema, completePose, mirrorPose, propSchema, type PoseSpec, type PoseSpecInput } from '../format/index.js';
import { renderSvg } from './index.js';

const ANNOTATIONS: NonNullable<PoseSpecInput['annotations']> = [
  { type: 'angle', at: 'elbowL', from: 'shoulderL', to: 'wristL' },
  { type: 'line', from: 'wristL', to: 'toeR', extend: 0.1, dashed: false },
  { type: 'plumb', at: 'kneeL', dashed: false },
  { type: 'arrow', from: 'wristL', to: 'headTop', curve: 0.2 },
  { type: 'label', at: 'elbowL', text: 'Lift', offset: [0.1, 0.2] },
  { type: 'point', at: 'handTipL' },
];

/** The props that are lines in the picture until E5-12. */
const FLAT_PROPS: NonNullable<PoseSpecInput['props']> = [
  { type: 'ground', width: 0.9 },
  { type: 'strap', from: 'handTipL', to: 'toeR', sag: 0.1 },
  { type: 'wall', x: 0.6, facing: 'right' },
];

const poseWith = (extra: Pick<PoseSpecInput, 'annotations' | 'props'>): PoseSpec => completePose({
  asanakit: 3, kind: 'pose', id: 't', name: 'T', ...extra,
  figure: { joints: { upperArmL: { abduct: 80 }, forearmL: 40, thighL: { abduct: 20 }, spine: { abduct: 10 } } },
});

/** The points of the lines and dots of one mark in the picture, without its text, which is never mirrored. A ruled style writes bare geometry. */
const pointsOf = (pose: PoseSpec, mark: string): [number, number][] => {
  const svg = renderSvg(pose, { style: 'blueprint', camera: 'front' });
  const start = svg.indexOf(mark);
  if (start < 0) throw new Error(`${mark} is not in the picture`);
  const from = svg.lastIndexOf('<', start);
  const drawn = svg[from + 1] === 'g' ? svg.slice(from, svg.indexOf('</g>', start)) : svg.slice(from, svg.indexOf('>', start));
  const paths = [...drawn.matchAll(/ d="([^"]+)"/g)].flatMap(([, d = '']) =>
    [...d.matchAll(/(-?[\d.]+)[ ,](-?[\d.]+)/g)].map(([, x, y]): [number, number] => [Number(x), Number(y)]));
  const pairs = [...drawn.matchAll(/ c?x[12]?="([^"]+)" c?y[12]?="([^"]+)"(?! fill="[^"]+" font)/g)]
    .map(([, x, y]): [number, number] => [Number(x), Number(y)]);
  return [...paths, ...pairs];
};

/** The middle of the hips is in the middle of the body, so its dot shows where the mirror stands in each picture. */
const middleOf = (pose: PoseSpec): number =>
  pointsOf({ ...pose, annotations: [...pose.annotations, { type: 'point', at: 'hipCenter' }] }, 'data-annotation="point"')[0]?.[0] ?? NaN;

const expectMirrored = (pose: PoseSpec, mark: string): void => {
  const mirrored = mirrorPose(pose);
  const seen = (each: PoseSpec, sign: 1 | -1): number[][] =>
    pointsOf(each, mark).map(([x, y]) => [sign * (x - middleOf(each)), y]).sort(([ax = 0, ay = 0], [bx = 0, by = 0]) => ax - bx || ay - by);
  const [before, after] = [seen(pose, -1), seen(mirrored, 1)];
  expect(before.length).toBeGreaterThan(0);
  expect(after).toHaveLength(before.length);
  after.forEach((point, i) => point.forEach((value, axis) => expect(value).toBeCloseTo(before[i]?.[axis] ?? NaN, 1)));
};

describe('a mirrored pose seen from the front', () => {
  test('is tested here with every type of annotation', () => {
    expect(ANNOTATIONS.map(({ type }) => type)).toEqual(annotationSchema.options.map((option) => option.shape.type.value));
    expect(propSchema.options).toHaveLength(8);
  });

  test.each(ANNOTATIONS.map((annotation) => [annotation.type, annotation] as const))('has the mirror image of %s', (type, annotation) => {
    expectMirrored(poseWith({ annotations: [annotation] }), `data-annotation="${type}"`);
  });

  test.each(FLAT_PROPS.map((prop) => [prop.type, prop] as const))('has the mirror image of %s', (type, prop) => {
    expectMirrored(poseWith({ props: [prop] }), `data-prop="${type}"`);
  });
});
