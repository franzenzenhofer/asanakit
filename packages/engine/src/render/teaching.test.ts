import { describe, expect, test } from 'vitest';
import type { CameraInput } from '../core/camera.js';
import { BREATHS, DRISHTI_IDS, parsePose, type PoseSpec, STYLE_IDS } from '../format/index.js';
import { renderSvg, type RenderOptions } from './index.js';

const poseWith = (...lines: readonly string[]): PoseSpec =>
  parsePose(['asanakit: 3', 'kind: pose', 'id: t', 'name: T', ...lines, ''].join('\n'), 't.pose.yaml');

const MARKS = { gaze: true, breath: true } as const;
const FULL = poseWith('drishti: urdhva', 'breath: inhale');

/** The part of a picture that is one mark, or nothing. */
const markIn = (svg: string, attribute: string): string | undefined =>
  new RegExp(`<g data-layer="${attribute}"[^]*?</g>`).exec(svg)?.[0];

const numbersIn = (mark = ''): [number, number][] =>
  [...mark.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);

/** The length of the way from the first point of a mark to its last, in the units of the picture. */
const reachOf = (mark: string | undefined): number => {
  const points = numbersIn(mark);
  const [first = [0, 0], last = [0, 0]] = [points[0], points.at(-1)];
  return Math.hypot(last[0] - first[0], last[1] - first[1]);
};

describe('marks are drawn only when somebody asks', () => {
  test('without the options the picture is the one it always was', () => {
    const bare = poseWith();
    expect(renderSvg(FULL)).toBe(renderSvg(bare));
    expect(renderSvg(FULL, { gaze: false, breath: false })).toBe(renderSvg(bare));
  });

  test('a pose without the fields gets no mark, and its picture does not change', () => {
    expect(renderSvg(poseWith(), MARKS)).toBe(renderSvg(poseWith()));
  });

  test('each option draws its own mark', () => {
    const [gaze, breath] = [renderSvg(FULL, { gaze: true }), renderSvg(FULL, { breath: true })];
    expect([markIn(gaze, 'gaze'), markIn(gaze, 'breath')]).toEqual([expect.stringContaining('data-drishti="urdhva"'), undefined]);
    expect([markIn(breath, 'gaze'), markIn(breath, 'breath')]).toEqual([undefined, expect.stringContaining('data-breath="inhale"')]);
  });
});

describe('the gaze', () => {
  const UP: RenderOptions = { gaze: true, styleOverride: { hand: 0 } };
  const from = (camera: CameraInput): string => renderSvg(FULL, { ...UP, camera });

  test('is three strokes of a ruler or a pen', () => {
    const strokesIn = (svg: string): unknown => markIn(svg, 'gaze')?.match(/<path data-part="stroke"/g);
    expect(strokesIn(from('front'))).toHaveLength(3);
    expect(strokesIn(renderSvg(FULL, { gaze: true }))).toHaveLength(3);
  });

  test('has an edge of paper, so it is seen on a black face too', () => {
    const svg = renderSvg(poseWith('drishti: nasagra'), { gaze: true, style: 'silhouette' });
    expect(markIn(svg, 'gaze')).toMatch(/<path data-part="edge"[^>]* stroke="#ffffff"/);
  });

  test('gets as short as the camera sees it', () => {
    // One scale for both: otherwise each picture is fitted to its figure.
    const stand = { scale: 300, floor: 500 };
    const length = (elevation: number): number =>
      reachOf(markIn(renderSvg(FULL, { ...UP, stand, camera: { azimuth: 0, elevation } }), 'gaze'));
    expect(length(60) / length(0)).toBeCloseTo(0.5, 3);
  });

  test.each(['top', 'bottom'] as const)('straight at the camera or away from it is one dot, seen from the %s', (camera) => {
    const mark = markIn(from(camera), 'gaze');
    expect(mark?.match(/<circle data-part="stroke"/g)).toHaveLength(1);
    expect(mark).not.toContain('<path');
  });

  test('lies over the figure when it comes toward the camera, and under it when it goes away', () => {
    const ahead = poseWith('drishti: nasagra');
    const isOver = (camera: CameraInput): boolean => {
      const svg = renderSvg(ahead, { gaze: true, camera });
      return svg.indexOf('data-layer="gaze"') > svg.indexOf('data-layer="figure"');
    };
    expect([isOver('front'), isOver('back')]).toEqual([true, false]);
  });

  test('stops at a target that is nearer than its end', () => {
    // Folded arms bring both hands close to the face.
    const near = poseWith('drishti: hastagra', 'figure: { joints: { upperArmL: 60, upperArmR: 60, forearmL: 140, forearmR: 140 } }');
    const far = poseWith('drishti: hastagra', 'figure: { joints: { upperArmL: 90, upperArmR: 90 } }');
    const length = (pose: PoseSpec): number => reachOf(markIn(renderSvg(pose, { ...UP, camera: 'side' }), 'gaze'));
    expect(length(near)).toBeLessThan(length(far));
  });
});

describe('the breath', () => {
  test('every value has a shape of its own', () => {
    const shapes = BREATHS.map((breath) => markIn(renderSvg(poseWith(`breath: ${breath}`), { breath: true }), 'breath')?.replace(breath, ''));
    expect(shapes).not.toContain(undefined);
    expect(new Set(shapes).size).toBe(BREATHS.length);
  });

  test('has its room even in a style without padding', () => {
    const svg = renderSvg(FULL, { breath: true, styleOverride: { padding: 0 } });
    for (const [x, y] of numbersIn(markIn(svg, 'breath'))) {
      expect(x).toBeGreaterThan(0);
      expect(x).toBeLessThan(600);
      expect(y).toBeGreaterThan(0);
    }
  });
});

test.each(STYLE_IDS)('style %s draws every mark', (style) => {
  for (const drishti of DRISHTI_IDS.filter((id) => id !== 'parsva')) {
    const svg = renderSvg(poseWith(`drishti: ${drishti}`, 'breath: hold'), { ...MARKS, style });
    expect(markIn(svg, 'gaze')).toBeDefined();
    expect(markIn(svg, 'breath')).toBeDefined();
  }
});
