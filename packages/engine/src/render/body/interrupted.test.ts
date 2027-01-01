/** Limbs and the trunk of a filled body, where one part runs in front of another. */
import { describe, expect, test } from 'vitest';
import type { BoneId } from '../../core/types.js';
import { parsePose, type PoseSpec } from '../../format/index.js';
import { renderSvg, sceneOf } from '../scene.js';
import { interruptedPaths } from './interrupted.js';
import type { PartId } from './parts.js';

const poseWith = (figure: string): PoseSpec => parsePose(`asanakit: 4\nkind: pose\nid: t\nname: T\nfigure: ${figure}\n`);
const ACROSS = poseWith('{ aim: { upperArmR: { azimuth: 20, elevation: -35 }, forearmR: { azimuth: 90, elevation: -10 } } }');
const SPREAD = poseWith('{ joints: { upperArmL: { abduct: 80 }, upperArmR: { abduct: 80 }, thighL: { abduct: 20 }, thighR: { abduct: 20 } } }');

/** The parts that have a gap when they go down in this order, seen from the front. */
const cutParts = (pose: PoseSpec, parts: readonly PartId[]): PartId[] =>
  [...interruptedPaths({ parts, isOver: (front, behind) => parts.indexOf(front) > parts.indexOf(behind) }, sceneOf(pose, { style: 'solid', camera: 'front' }).ctx).keys()];

describe('the parts that are interrupted', () => {
  test('an arm across the chest takes its gap out of the trunk, and a trunk in front takes one out of the arm', () => {
    expect(cutParts(ACROSS, ['torso', 'forearmR'])).toEqual(['torso']);
    expect(cutParts(ACROSS, ['forearmR', 'torso'])).toEqual(['forearmR']);
  });

  test.each([
    [['torso', 'upperArmL', 'forearmL', 'handL']],
    [['torso', 'thighR', 'shinR', 'footR']],
  ] as const)('those that only meet at their joints stay whole, in either order: %j', (chain) => {
    expect(cutParts(SPREAD, chain)).toEqual([]);
    expect(cutParts(SPREAD, [...chain].reverse())).toEqual([]);
  });

  test('the head is never cut', () => {
    expect(cutParts(SPREAD, ['head', 'torso', 'upperArmL'])).toEqual([]);
  });
});

describe('in the picture', () => {
  const pathOf = (mark: string, svg: string): string => new RegExp(`${mark}"[^>]* d="([^"]+)"`).exec(svg)?.[1] ?? '';
  const filled = (occlusionGap: number): string =>
    renderSvg(ACROSS, { style: 'solid', camera: 'front', styleOverride: { figure: { occlusionGap } } });

  test('without a gap in the style the trunk keeps its smooth path', () => {
    expect(pathOf('data-part="torso', filled(0))).toContain('Q');
    expect(pathOf('data-part="torso', filled(0.01))).not.toContain('Q');
  });

  test.each(['shinL', 'footR'] as const satisfies readonly BoneId[])('%s, which nothing hides, keeps its own path', (bone) => {
    expect(pathOf(`data-bone="${bone}`, filled(0.01))).toBe(pathOf(`data-bone="${bone}`, filled(0)));
  });

  test('an outlined body has lines between its parts already and gets no gap', () => {
    const outlined = (occlusionGap: number): string =>
      renderSvg(ACROSS, { styleOverride: { hand: 0, figure: { body: 'outline', strokeWidth: 0.012, occlusionGap } } });
    expect(outlined(0.01)).toBe(outlined(0));
  });
});
