import { describe, expect, test } from 'vitest';
import { boundsOfPoints } from '../core/bounds.js';
import type { CameraInput } from '../core/camera.js';
import { completePose, mirrorPose, type PoseSpec, type PoseSpecInput } from '../format/index.js';
import { REGULAR } from './font.js';
import { layoutGrid, renderSheetPages, renderSvg } from './index.js';
import { measureText } from './text-width.js';

type Annotations = NonNullable<PoseSpecInput['annotations']>;
type Joints = NonNullable<PoseSpecInput['figure']>['joints'];

const LONG = 'Press the outer edge of the back foot down and lift the arch of it up.';
const CAMERAS: readonly CameraInput[] = ['front', 'side', 'back', 'three-quarter', { azimuth: 63, elevation: 35, roll: 10 }];

const poseWith = (annotations: Annotations, joints: Joints = {}): PoseSpec =>
  completePose({ asanakit: 3, kind: 'pose', id: 't', name: 'T', annotations, figure: { joints } });

/** Every end of a thing an annotation draws, in the units of the picture or cell. */
type Point = readonly [x: number, y: number];

const attr = (tag: string, name: string): number => Number(new RegExp(` ${name}="([^"]+)"`).exec(tag)?.[1] ?? NaN);

/** The four corners that the letters of a text stay within. */
const cornersOf = (tag: string, text: string): Point[] => {
  const [x, y, size] = [attr(tag, 'x'), attr(tag, 'y'), attr(tag, 'font-size')];
  const width = measureText(text, REGULAR, size);
  const anchor = /text-anchor="(\w+)"/.exec(tag)?.[1] ?? 'start';
  const left = x - { start: 0, middle: width / 2, end: width }[anchor as 'start' | 'middle' | 'end'];
  return [[left, y - size / 2], [left + width, y + size / 2]];
};

const layerOf = (svg: string): string => /\n( *)<g data-layer="annotations">[\s\S]*?\n\1<\/g>/.exec(svg)?.[0] ?? '';

const drawnPoints = (layer: string): Point[] => [
  ...[...layer.matchAll(/(<text[^>]*>)([^<]*)</g)].flatMap(([, tag = '', text = '']) => cornersOf(tag, text)),
  ...[...layer.matchAll(/ d="([^"]+)"/g)].flatMap(([, d = '']) => pathPoints(d)),
  ...[...layer.matchAll(/<line[^>]*>/g)].flatMap(([tag]): Point[] => [
    [attr(tag, 'x1'), attr(tag, 'y1')], [attr(tag, 'x2'), attr(tag, 'y2')],
  ]),
];

/** The points of a path. A quadratic curve is walked along, because its control point is not on it. */
const pathPoints = (d: string): Point[] => {
  const numbers = (part: string): number[] => part.split(',').map(Number);
  const curve = /^M([^A-Z]+)Q([^A-Z]+)$/.exec(d);
  if (curve === null) return [...d.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map(([, x, y]): Point => [Number(x), Number(y)]);
  const [x0 = NaN, y0 = NaN] = numbers(curve[1] ?? '');
  const [x1 = NaN, y1 = NaN, x2 = NaN, y2 = NaN] = numbers(curve[2] ?? '');
  return Array.from({ length: 101 }, (_, i): Point => {
    const t = i / 100;
    const [a, b, c] = [(1 - t) ** 2, 2 * t * (1 - t), t ** 2];
    return [a * x0 + b * x1 + c * x2, a * y0 + b * y1 + c * y2];
  });
};

/** An SVG has three decimals, so the end of a long line of letters is known to a hundredth. */
const ROUNDING = 0.01;

const expectInside = (points: readonly Point[], width: number, height: number): void => {
  expect(points.length).toBeGreaterThan(0);
  for (const [x, y] of points) {
    expect(x).toBeGreaterThanOrEqual(-ROUNDING);
    expect(x).toBeLessThanOrEqual(width + ROUNDING);
    expect(y).toBeGreaterThanOrEqual(-ROUNDING);
    expect(y).toBeLessThanOrEqual(height + ROUNDING);
  }
};

/** Each of them reaches out of the picture when only its landmarks are measured. */
const WIDE: readonly (readonly [string, Annotations[number]])[] = [
  ['a label of 70 characters', { type: 'label', at: 'ankleL', text: LONG }],
  ['a label of 70 characters to the left', { type: 'label', at: 'ankleR', text: LONG, offset: [-0.08, 0.04] }],
  ['a word that never ends', { type: 'label', at: 'ankleL', text: 'x'.repeat(70) }],
  ['a large arc', { type: 'angle', at: 'kneeL', from: 'hipJointL', to: 'ankleL', radius: 0.7 }],
  ['an angle with a long label', { type: 'angle', at: 'kneeL', from: 'hipJointL', to: 'ankleL', label: LONG }],
  ['a line that goes on', { type: 'line', from: 'wristR', to: 'wristL', extend: 0.8, label: LONG }],
  ['a plumb line', { type: 'plumb', at: 'handTipL', label: LONG }],
  ['an arrow with a wide bow', { type: 'arrow', from: 'toeL', to: 'headTop', curve: -1.5, label: LONG }],
  ['a point', { type: 'point', at: 'handTipL', label: LONG }],
];

describe('what an annotation draws', () => {
  test('the long label has 70 characters', () => {
    expect(LONG).toHaveLength(70);
  });

  // Without the air a style leaves around everything, so nothing is inside by luck.
  test.each(WIDE)('%s stays inside the picture', (_name, annotation) => {
    for (const camera of CAMERAS) {
      const svg = renderSvg(poseWith([annotation]), { camera, width: 600, height: 800, styleOverride: { padding: 0 } });
      expectInside(drawnPoints(layerOf(svg)), 600, 800);
    }
  });

  test.each(WIDE)('%s stays inside its cell on a sheet', (_name, annotation) => {
    const poses = [poseWith([]), poseWith([annotation]), poseWith([annotation])];
    const layout = layoutGrid(poses, { columns: 3, cellWidth: 200, cellHeight: 260, drawing: { styleOverride: { padding: 0 } } });
    const cells = renderSheetPages(layout).join('').split(' data-cell=').slice(1);
    expect(cells).toHaveLength(3);
    for (const cell of cells.slice(1)) expectInside(drawnPoints(layerOf(cell)), 200, 260);
  });

  test('a long label is broken into lines and keeps every word', () => {
    const layer = layerOf(renderSvg(poseWith([{ type: 'label', at: 'ankleL', text: LONG }])));
    const lines = [...layer.matchAll(/<text[^>]*>([^<]*)</g)].map(([, text]) => text);
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.join(' ')).toBe(LONG);
  });

  test.each([[0.04, 'max'], [-0.04, 'min']] as const)('its nearest line is at the end of its leader, %s up', (up, nearest) => {
    const layer = layerOf(renderSvg(poseWith([{ type: 'label', at: 'kneeL', text: LONG, offset: [0.08, up] }])));
    const heights = [...layer.matchAll(/<text[^>]*>/g)].map(([tag]) => attr(tag, 'y'));
    expect(Math[nearest](...heights)).toBeCloseTo(attr(/<line[^>]*>/.exec(layer)?.[0] ?? '', 'y2'), 2);
  });
});

describe('the number of an angle', () => {
  const KNEE: Annotations = [{ type: 'angle', at: 'kneeL', from: 'hipJointL', to: 'ankleL' }];
  const numberIn = (pose: PoseSpec, camera: CameraInput): string | undefined =>
    /<text[^>]*>([^<]*)</.exec(layerOf(renderSvg(pose, { camera })))?.[1];

  test.each([0, 35, 90, 140])('is the angle in space from 5 cameras, with the knee bent by %s', (flex) => {
    const pose = poseWith(KNEE, { shinL: { flex } });
    expect(CAMERAS.map((camera) => numberIn(pose, camera))).toEqual(CAMERAS.map(() => `${180 - flex}°`));
  });

  test('has an arc where both limbs have a direction in the picture', () => {
    const pose = poseWith(KNEE, { shinL: { flex: 90 } });
    expect(layerOf(renderSvg(pose, { camera: 'side' }))).toContain('<path');
  });

  test('has no arc where a limb points at the camera', () => {
    const layer = layerOf(renderSvg(poseWith(KNEE, { shinL: { flex: 90 } }), { camera: 'front' }));
    expect(layer).toContain('90°');
    expect(layer).not.toContain('<path');
  });

  test.each([
    { from: 'kneeL', to: 'ankleL' }, { from: 'ankleL', to: 'kneeL' }, { from: 'kneeL', to: 'ankleL', label: '90°' },
  ] as const)('is left out where two of the landmarks are one, whoever wrote it: %o', (ends) => {
    const layer = layerOf(renderSvg(poseWith([{ type: 'angle', at: 'kneeL', ...ends }])));
    expect(layer).toContain('data-annotation="angle"');
    expect(layer).not.toContain('<text');
    expect(layer).not.toContain('<path');
  });
});

describe('a plumb line', () => {
  const PLUMB: Annotations = [{ type: 'plumb', at: 'hipCenter', dashed: false }];
  const heightsIn = (svg: string): number[] => {
    const [line = ''] = /<line[^>]*>/.exec(layerOf(svg)) ?? [];
    return [attr(line, 'y1'), attr(line, 'y2')].sort((a, b) => a - b);
  };

  test.each([[200, 800], [800, 200], [600, 800]])('is as high as a picture of %i x %i', (width, height) => {
    expect(heightsIn(renderSvg(poseWith(PLUMB), { width, height }))).toEqual([0, height]);
  });

  test('ends at the words, which it would cross out', () => {
    const pose: PoseSpec = { ...poseWith(PLUMB), cues: ['Stand tall'] };
    const svg = renderSvg(pose, { width: 200, height: 800, title: true, caption: true });
    const [name, cue] = [...svg.matchAll(/<text[^>]*>/g)].map(([tag]) => attr(tag, 'y'));
    const [top = NaN, bottom = NaN] = heightsIn(svg);
    expect(top).toBeGreaterThan(name ?? NaN);
    expect(top).toBeLessThan(150);
    expect(bottom).toBeLessThan(cue ?? NaN);
    expect(bottom).toBeGreaterThan(700);
  });

  test('takes the height that its cell on a sheet has for the figure', () => {
    const layout = layoutGrid([poseWith(PLUMB)], { columns: 1, cellWidth: 200, cellHeight: 800 });
    const [cell] = layout.pages.flatMap(({ cells }) => cells.filter(({ kind }) => kind === 'pose'));
    const [top = NaN, bottom = NaN] = heightsIn(renderSheetPages(layout).join(''));
    const name = cell?.kind === 'pose' ? (cell.names.at(-1)?.at[1] ?? NaN) : NaN;
    expect(top).toBeGreaterThan(name);
    expect(top).toBeLessThan(100);
    expect(bottom).toBe(800);
  });
});

describe('the head of an arrow', () => {
  const ARROW: Annotations = [{ type: 'arrow', from: 'hipCenter', to: 'headTop', curve: 0.2, color: '#123456' }];

  test('is there only with an arrow, in the colour of its line', () => {
    expect(renderSvg(poseWith([]))).not.toMatch(/marker|<defs|data-part="arrowhead"/);
    const layer = layerOf(renderSvg(poseWith(ARROW)));
    expect(layer).toMatch(/<path data-part="arrowhead" [^>]*fill="#123456"/);
  });

  /** The way from the middle of its base to its tip. */
  const headDirection = (corners: readonly Point[]): Point => {
    const [left, tip, right] = corners;
    if (left === undefined || tip === undefined || right === undefined) throw new Error('no arrowhead was drawn');
    return [tip[0] - (left[0] + right[0]) / 2, tip[1] - (left[1] + right[1]) / 2];
  };

  test('points along an upright arrow', () => {
    const straight = layerOf(renderSvg(poseWith([{ type: 'arrow', from: 'hipCenter', to: 'headTop' }])));
    const [across, down] = headDirection(pathPoints(/data-part="arrowhead" d="([^"]+)"/.exec(straight)?.[1] ?? ''));
    expect(across).toBeCloseTo(0, 2);
    expect(down).toBeLessThan(-1);
  });

  test('is a dot where the arrow points at the camera', () => {
    const forward = poseWith([{ type: 'arrow', from: 'kneeL', to: 'hipJointL' }], { thighL: { flex: 90 } });
    const layer = layerOf(renderSvg(forward, { camera: 'front' }));
    expect(layer).toContain('<circle');
    expect(layer).not.toContain('<path');
  });

  test('needs no id, so pictures on one page share none, not even two of one pose', () => {
    const [plain, red] = [poseWith(ARROW), poseWith([{ type: 'arrow', from: 'toeL', to: 'headTop', color: '#c00000' }])];
    const sheet = renderSheetPages(layoutGrid([plain, red, plain], { columns: 3, cellWidth: 200, cellHeight: 260 })).join('');
    const page = `<html>${sheet}${renderSvg(plain)}${renderSvg(plain, { style: 'blueprint' })}</html>`;
    expect(page.match(/data-part="arrowhead"/g)).toHaveLength(5);
    expect(page).not.toMatch(/ id="|url\(#/);
  });
});

describe('the text of a mirrored pose', () => {
  const JOINTS: Joints = { upperArmL: { abduct: 80 }, forearmL: 40, thighL: { abduct: 20 }, spine: { abduct: 10 } };
  const SIDED: Annotations = [
    { type: 'angle', at: 'elbowL', from: 'shoulderL', to: 'wristL', label: 'Bend' },
    { type: 'line', from: 'kneeL', to: 'ankleL', label: 'Upright' },
    { type: 'line', from: 'shoulderL', to: 'elbowL', label: 'Level' },
    { type: 'plumb', at: 'kneeL', label: 'Over the ankle' },
    { type: 'arrow', from: 'wristL', to: 'headTop', curve: 0.2, label: 'Up' },
    { type: 'label', at: 'elbowL', text: 'Lift', offset: [0.1, 0.2] },
    { type: 'point', at: 'handTipL', label: 'Look' },
  ];
  /** The text and the dot on the middle of the hips, which is where the mirror stands. */
  const layerWithHips = (pose: PoseSpec): string => {
    const [hips] = poseWith([{ type: 'point', at: 'hipCenter' }]).annotations;
    if (hips === undefined) throw new Error('the dot on the hips is missing');
    return layerOf(renderSvg({ ...pose, annotations: [...pose.annotations, hips] }, { camera: 'front' }));
  };

  /** The middle of a text, sideways from the middle of the hips, and its height. */
  const place = (pose: PoseSpec): Point => {
    const layer = layerWithHips(pose);
    const words = /(<text[^>]*>)([^<]*)</.exec(layer);
    const hips = layer.match(/<circle[^>]*>/g)?.at(-1);
    if (words === null || hips === undefined) throw new Error('no text or no hips in the picture');
    const [, tag = '', text = ''] = words;
    const { minX, maxX, minY } = boundsOfPoints(cornersOf(tag, text));
    return [(minX + maxX) / 2 - attr(hips, 'cx'), minY];
  };

  test.each(SIDED.map((annotation) => [annotation.type, annotation] as const))('stands on the other side: %s', (_type, annotation) => {
    const pose = poseWith([annotation], JOINTS);
    const [before, after] = [place(pose), place(mirrorPose(pose))];
    expect(Math.abs(before[0])).toBeGreaterThan(1);
    expect(after[0]).toBeCloseTo(-before[0], 1);
    expect(after[1]).toBeCloseTo(before[1], 1);
  });
});
