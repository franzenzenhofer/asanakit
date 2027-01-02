/** A mat seen along its plane is the line of the floor. It does not end under an arm or a leg: it reaches past the whole figure on both sides. */
import { describe, expect, test, vi } from 'vitest';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import { HEAD_RADII, type PoseSpec, renderSvg } from '@franzenzenhofer/asanakit-engine';
import { breathe } from './breathe.js';
import { pathContours } from './path-points.js';
import { unitsPerStature } from './picture-scale.js';

/** Every asana in four styles: a busy computer needs longer than for other tests. */
vi.setConfig({ testTimeout: 180_000 });

const SIZE = 800;
const poses = [...bundledLibrary().poses.values()].filter(({ props }) => props.some(({ type }) => type === 'mat'));

interface Reach {
  readonly left: number;
  readonly right: number;
}

const reachOf = (paths: readonly string[]): Reach => {
  const across = paths.flatMap((d) => pathContours(d).flat().map(([x]) => x));
  return { left: Math.min(...across), right: Math.max(...across) };
};

/** In picture units, how far the line goes on past the ink of the figure on the side where it goes on least. */
const beyond = (svg: string): number => {
  const marks = [...svg.matchAll(/<path data-(bone|part|prop)="(\w+)"[^>]* d="([^"]+)"/g)];
  const floor = reachOf(marks.filter(([, kind, name]) => kind === 'prop' && name === 'mat').map(([, , , d = '']) => d));
  const figure = reachOf(marks.filter(([, kind]) => kind !== 'prop').map(([, , , d = '']) => d));
  expect(floor.left).toBeGreaterThan(0);
  expect(floor.right).toBeLessThan(SIZE);
  return Math.min(figure.left - floor.left, floor.right - figure.right);
};

/** Anatomy is Outline with muscles on it. */
describe.each(['stick', 'blueprint', 'outline', 'solid'] as const)('in %s', (style) => {
  test.each(['front', 'back'] as const)('the line of the floor goes on by half a head past the figure, seen from the %s', async (camera) => {
    const found: string[] = [];
    for (const pose of poses) {
      const bare: PoseSpec = { ...pose, annotations: [], props: pose.props.filter(({ type }) => type === 'mat') };
      const options = { style, camera, width: SIZE, height: SIZE } as const;
      const past = beyond(renderSvg(bare, options)) / unitsPerStature(bare, options);
      if (past < HEAD_RADII.up) found.push(`${pose.id}: ${past.toFixed(3)}`);
      await breathe();
    }
    expect(found).toEqual([]);
  });
});
