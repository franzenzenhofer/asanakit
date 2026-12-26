/**
 * The sine of an angle may differ in its last bit from one processor or Node version to the next. So no line may come or go
 * because of that bit: a camera turned by next to nothing stands for the other machine.
 */
import { describe, expect, test, vi } from 'vitest';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import { type CameraInput, type PoseSpec, renderSvg, resolveCamera, STYLE_IDS, type StyleId } from '@franzenzenhofer/asanakit-engine';
import { breathe } from './breathe.js';

// Each draws every pose twice, and on a slow machine beside the other tests that takes longer than 30 seconds.
vi.setConfig({ testTimeout: 120_000 });

const poses = [...bundledLibrary().poses.values()];

/** In degrees: a hundred times the error of an angle that is computed in a few steps, and nothing that anybody could see. */
const NEXT_TO_NOTHING = 1e-12;

/** The numbers have 3 decimals. The last one may be another, and the control points of a curve pass that on. */
const PRINTED = 0.0051;

const drawn = (pose: PoseSpec, view: CameraInput, style: StyleId, turn: number): string => {
  const camera = resolveCamera(view);
  return renderSvg(pose, { camera: { ...camera, azimuth: camera.azimuth + turn, elevation: camera.elevation + turn }, style, width: 1000, height: 1000 });
};

const numbersIn = (svg: string): number[] => [...svg.matchAll(/-?\d+(?:\.\d+)?/g)].map(([number]) => Number(number));

/** From straight ahead most of a figure lies exactly beside, before or behind something, so there the last bit counts most. */
const VIEWS = STYLE_IDS.flatMap((style) => (['own', 'front', 'back', 'top'] as const).map((view) => ({ style, view })));

describe('a camera that is turned by next to nothing', () => {
  test.each(VIEWS)('draws the same lines in style $style, camera $view', async ({ style, view }) => {
    const others: string[] = [];
    for (const pose of poses) {
      await breathe();
      const camera = view === 'own' ? pose.camera : view;
      const numbers = numbersIn(drawn(pose, camera, style, 0));
      for (const turn of [NEXT_TO_NOTHING, -NEXT_TO_NOTHING]) {
        const turned = numbersIn(drawn(pose, camera, style, turn));
        const isSame = turned.length === numbers.length && turned.every((number, i) => Math.abs(number - (numbers[i] as number)) < PRINTED);
        if (!isSame) others.push(`${pose.id} ${turn > 0 ? 'more' : 'less'}: ${String(numbers.length)} and ${String(turned.length)} numbers`);
      }
    }
    expect(others).toEqual([]);
  });
});
