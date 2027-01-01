/** A limb of a line figure before the head and behind it. */
import { describe, expect, test } from 'vitest';
import { parsePose, type PoseSpec } from '../format/index.js';
import { headCrossings } from './head-crossings.js';
import { renderSvg, sceneOf } from './scene.js';

/** The right arm goes up beside the head and the forearm over the face, or behind the head. */
const armAt = (azimuth: number): PoseSpec =>
  parsePose(`asanakit: 3\nkind: pose\nid: t\nname: T\nfigure: { aim: { upperArmR: { azimuth: ${azimuth}, elevation: 40 }, forearmR: { azimuth: 90, elevation: 20 } } }\n`);
const [BEFORE, BEHIND] = [armAt(0), armAt(180)];
const ofForearm = (pose: PoseSpec, camera: 'front' | 'back'): boolean | undefined =>
  headCrossings(sceneOf(pose, { camera }).ctx).find(({ bone }) => bone === 'forearmR')?.isInFront;

const order = (svg: string): string[] => [...svg.matchAll(/data-bone="(\w+)"/g)].map(([, bone = '']) => bone);
const pathOf = (svg: string, part: string): string => new RegExp(`data-part="${part}" d="([^"]*)"`).exec(svg)?.[1] ?? '';

describe('a limb at the head', () => {
  test('is before it or behind it, and the other way round from the back', () => {
    expect([ofForearm(BEFORE, 'front'), ofForearm(BEFORE, 'back')]).toEqual([true, false]);
    expect([ofForearm(BEHIND, 'front'), ofForearm(BEHIND, 'back')]).toEqual([false, true]);
  });

  test('is drawn before the head if the head hides it, and after it if not', () => {
    const [front, back] = [order(renderSvg(BEFORE, { camera: 'front' })), order(renderSvg(BEFORE, { camera: 'back' }))];
    expect(front.indexOf('forearmR')).toBeGreaterThan(front.indexOf('head'));
    expect(back.indexOf('forearmR')).toBeLessThan(back.indexOf('head'));
  });

  test.each(['stick', 'blueprint'] as const)('the outline of the head stops beside a limb in front of it, and nowhere else, in style %s', (style) => {
    const pieces = (pose: PoseSpec): number => pathOf(renderSvg(pose, { style, camera: 'front' }), 'head-rim').split('M').length - 1;
    expect(pieces(BEFORE)).toBeGreaterThan(1);
    // A ruler draws a whole head in one stroke with its paper.
    expect(pieces(BEHIND)).toBe(style === 'stick' ? 1 : 0);
  });

  test('the neck ends at the head and a style with a body has no lines: neither crosses it', () => {
    expect(headCrossings(sceneOf(BEFORE, { camera: 'front' }).ctx).map(({ bone }) => bone)).not.toContain('neck');
    expect(headCrossings(sceneOf(BEFORE, { camera: 'front', style: 'solid' }).ctx)).toEqual([]);
  });

  test('a figure without gaps has none at the head either', () => {
    const svg = renderSvg(BEFORE, { camera: 'front', styleOverride: { figure: { occlusionGap: 0 } } });
    expect(pathOf(svg, 'head-rim').split('M')).toHaveLength(2);
  });
});
