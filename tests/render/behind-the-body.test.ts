/** What a person lies on or sits on is behind them: the edge of a mat is seen beside a body, and never in the gaps between its parts. */
import { expect, test, vi } from 'vitest';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import { type CameraInput, type PoseSpec, renderSvg } from '@franzenzenhofer/asanakit-engine';
import { foundIn } from './breathe.js';
import { pathContours, type Point, windingAt } from './path-points.js';

/** Every asana of the library: a busy computer needs longer than for other tests. */
vi.setConfig({ testTimeout: 180_000 });

const poses = [...bundledLibrary().poses.values()];
const SIZE = { width: 800, height: 800 } as const;

/** The outlines of every path of this kind by its name, without those of which nothing is drawn. */
const shapesIn = (svg: string, kind: 'bone' | 'part' | 'prop'): ReadonlyMap<string, Point[][]> =>
  new Map([...svg.matchAll(new RegExp(`<path data-${kind}="(\\w+)"[^>]* d="([^"]+)"`, 'g'))].map(([, id = '', d = '']) => [id, pathContours(d)]));

const bodyIn = (svg: string): ReadonlyMap<string, Point[][]> => new Map([...shapesIn(svg, 'bone'), ...shapesIn(svg, 'part')]);

/** In units of the picture, a little more than the pen of a mat is wide. Just inside the edge of a body a line may still end. */
const PEN = 6;

const isDeepIn = (body: Point[][], [x, y]: Point): boolean =>
  [[0, 0], [PEN, 0], [-PEN, 0], [0, PEN], [0, -PEN]].every(([dx = 0, dy = 0]) => windingAt(body, [x + dx, y + dy]) !== 0);

/** Places, a unit apart, where ink of the mat lies in the whole body but not in what is drawn of it: there the ink shows through a gap. */
const inGaps = (pose: PoseSpec, camera: CameraInput): number => {
  const options = { ...SIZE, style: 'solid', camera } as const;
  const drawn = renderSvg(pose, options);
  const parts = bodyIn(drawn);
  const whole = bodyIn(renderSvg(pose, { ...options, styleOverride: { figure: { occlusionGap: 0 } } }));
  const [body, left] = [[...whole].filter(([id]) => parts.has(id)).flatMap(([, shape]) => shape), [...parts.values()].flat()];
  const points = (shapesIn(drawn, 'prop').get('mat') ?? []).flat().filter((point) => isDeepIn(body, point) && windingAt(left, point) === 0);
  return new Set(points.map(([x, y]) => `${Math.round(x)} ${Math.round(y)}`)).size;
};

/** A corner of the ink may lie on the edge of a gap. */
const BY_CHANCE = 2;

test.each([['virasana'], ['yoga-mudra'], ['baddha-konasana']])('no edge of the mat shows through %s', (id) => {
  expect(inGaps(bundledLibrary().poses.get(id) as PoseSpec, (bundledLibrary().poses.get(id) as PoseSpec).camera)).toBeLessThanOrEqual(BY_CHANCE);
});

test.each(['three-quarter', 'top'] as const)('no edge of a mat shows through any figure, seen from %s', async (camera) => {
  const wrong = await foundIn(poses, (pose) => inGaps(pose, camera) > BY_CHANCE);
  expect(wrong.map(({ id }) => id)).toEqual([]);
});
