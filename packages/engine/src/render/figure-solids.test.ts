import { describe, expect, test } from 'vitest';
import { OUTER_TOES, bodyPoint } from '../core/body.js';
import { lowestHeight, touchPoint } from '../core/ellipsoid.js';
import { lowestPointOf } from '../core/floor.js';
import type { LandmarkId, Skeleton } from '../core/types.js';
import { completePose, type PoseSpec, type PoseSpecInput } from '../format/index.js';
import { solvePose } from '../solve.js';
import { figureSolids, setOnFloor } from './figure-solids.js';
import { projectLandmarks, unproject } from './landmarks.js';
import { renderSvg } from './scene.js';
import { resolveStyle, type Style } from './styles.js';

const poseOf = (figure: PoseSpecInput['figure'] = {}): PoseSpec =>
  completePose({ asanakit: 4, kind: 'pose', id: 'test', name: 'Test', figure, props: [{ type: 'mat' }] });
const styleOf = (body: Style['figure']['body']): Style => resolveStyle(undefined, { figure: { body } });

const LYING = poseOf({ root: { pitch: -90 } });
const [LINES, SOLID, OUTLINE] = [styleOf('line'), styleOf('solid'), styleOf('outline')];

const lowestOf = (skeleton: Skeleton, style: Style): number =>
  Math.min(...figureSolids(skeleton, style).map(({ ellipsoids, outline }) => lowestHeight(ellipsoids) - (outline?.thickness ?? 0)));

describe('the figure of a style in space', () => {
  const standing = solvePose(poseOf());
  const partOf = (style: Style, name: string) => figureSolids(standing, style).filter(({ part }) => part === name);

  test('a line figure is made of round sticks, half as thick to each side as the ink of the pen', () => {
    const [thigh] = partOf({ ...LINES, hand: 0 }, 'bone:thighL');
    expect(thigh?.ellipsoids.map(({ radii }) => radii.side)).toEqual([LINES.figure.strokeWidth / 2, LINES.figure.strokeWidth / 2]);
    expect([thigh?.colour, thigh?.outline]).toEqual([LINES.figure.strokeLeft, null]);
  });

  test('its feet end at the outer toes, as on paper, and its neck at the head', () => {
    const [foot] = partOf(LINES, 'bone:footR');
    expect(foot?.ellipsoids[1]?.centre).toEqual(bodyPoint(standing.bones.footR, OUTER_TOES, standing.scale));
    const [neck, head] = [partOf(LINES, 'bone:neck')[0], partOf(LINES, 'bone:head')[0]];
    const chin = touchPoint(head?.ellipsoids ?? [], [0, -1, 0]);
    // The neck ends in the middle of the line round the head.
    const line = (head?.outline?.thickness ?? NaN) / 2;
    [chin[0], chin[1] - line, chin[2]].forEach((value, axis) => expect(neck?.ellipsoids[1]?.centre[axis]).toBeCloseTo(value, 9));
  });

  test('a filled body has the colours of its sides, and an outlined one is paper with a line round it', () => {
    expect(partOf(SOLID, 'bone:clavicleL')[0]).toMatchObject({ colour: SOLID.figure.stroke, outline: null });
    expect(partOf(SOLID, 'bone:thighL')[0]).toMatchObject({ colour: SOLID.figure.strokeLeft, outline: null });
    expect(partOf(OUTLINE, 'bone:thighL')[0]).toMatchObject({
      colour: OUTLINE.background, outline: { colour: OUTLINE.figure.strokeLeft, thickness: OUTLINE.figure.strokeWidth },
    });
  });

  test('a style without a head has none', () => {
    expect(partOf(resolveStyle(undefined, { head: { shape: 'none' } }), 'bone:head')).toEqual([]);
  });
});

describe('a figure on the floor and not in it', () => {
  test.each([['lines', LINES], ['a filled body', SOLID], ['an outlined body', OUTLINE]] as const)('%s, lying', (_, style) => {
    const solved = solvePose(LYING);
    expect(lowestOf(solved, style)).toBeLessThan(-0.04);
    const placed = setOnFloor(solved, style);
    expect(lowestOf(placed, style)).toBeCloseTo(0, 9);
    if (style !== LINES) expect(setOnFloor(placed, style)).toBe(placed);
  });

  test('a body lies on it with its whole length, and of a line figure only the head is raised by more than the line is thick', () => {
    const solved = solvePose(LYING);
    const over = (style: Style, part: LandmarkId): number => lowestPointOf(setOnFloor(solved, style), part);
    for (const part of ['ankleL', 'kneeR', 'hipCenter', 'chest'] as const) expect(Math.abs(over(SOLID, part)), part).toBeLessThan(0.01);
    const lines = setOnFloor(solved, LINES);
    const rise = (part: LandmarkId): number => lines.landmarks[part][1] - solved.landmarks[part][1];
    for (const part of ['ankleL', 'kneeR', 'hipCenter', 'chest', 'neckBase'] as const) expect(rise(part), part).toBeCloseTo(rise('wristL'), 5);
    expect(rise('headCenter')).toBeGreaterThan(rise('hipCenter') + 0.04);
  });

  test('one that floats stays where it is', () => {
    const floating = solvePose(poseOf({ grounded: false, root: { position: [0, 1, 0] } }));
    expect(setOnFloor(floating, SOLID)).toBe(floating);
  });

  test('one that was posed under the floor is still seen there', () => {
    const sunk = solvePose(poseOf({ grounded: false, root: { position: [0, 0.2, 0], pitch: -90 } }));
    const deeper = solvePose(poseOf({ grounded: false, root: { position: [0, -0.2, 0], pitch: -90 } }));
    expect(setOnFloor(sunk, SOLID)).toBe(sunk);
    expect(lowestOf(setOnFloor(deeper, SOLID), SOLID)).toBeCloseTo(deeper.bounds.minY, 9);
  });
});

describe('the picture of a lying figure, from the side', () => {
  const picture = { camera: { azimuth: 90 }, width: 600, height: 600 } as const;
  const heightOf = (style: Style, y: number): number => {
    const options = { ...picture, styleOverride: { hand: 0, figure: { body: style.figure.body } } };
    return unproject({ x: 300, y, depth: 0 }, LYING, options)[1];
  };

  test('shows a body above the line of its mat, and a line figure on it', () => {
    for (const style of [LINES, SOLID]) {
      const options = { ...picture, styleOverride: { hand: 0, figure: { body: style.figure.body } } };
      const [, y = ''] = /data-prop="mat"[^]*?d="M[^,]+,([\d.]+)/.exec(renderSvg(LYING, options)) ?? [];
      const mat = heightOf(style, Number(y));
      const solved = solvePose(LYING);
      const rise = setOnFloor(solved, style).landmarks.hipCenter[1] - solved.landmarks.hipCenter[1];
      // The mat is less than a hundredth thick, and a head is more than five deep.
      expect(Math.abs(mat - (style.figure.body === 'line' ? 0 : -rise)), style.figure.body).toBeLessThan(0.01);
    }
  });

  test('gives every point back where the solver has it, although the body is drawn higher', () => {
    const options = { ...picture, styleOverride: { figure: { body: 'solid' } } } as const;
    const knee = unproject(projectLandmarks(LYING, options).kneeL, LYING, options);
    solvePose(LYING).landmarks.kneeL.forEach((value, axis) => expect(knee[axis]).toBeCloseTo(value, 6));
  });
});
