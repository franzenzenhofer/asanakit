/** Where the neck meets the head in an outlined body: one skin, lines of one width, and no end of a line that looks out. */
import { describe, expect, test } from 'vitest';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import { type PoseSpec, renderSvg } from '@franzenzenhofer/asanakit-engine';
import { isDeepIn, lengthOf, outlinePicture } from './contour-lines.js';
import { pathContours, type Point } from './path-points.js';

const poseOf = (id: string): PoseSpec => {
  const pose = bundledLibrary().poses.get(id);
  if (pose === undefined) throw new Error(id);
  return pose;
};

describe('a head that is tilted back', () => {
  /** In line widths. */
  const IN_THE_FACE = 1.5;

  test.each([['urdhva-hastasana', 'front'], ['virabhadrasana-a', 'front'], ['adho-mukha-vrksasana', 'front'], ['yoga-mudra', 'top']] as const)(
    'has no collar in its face: %s from %s', (id, view) => {
      const { line, shapes, strokes } = outlinePicture(poseOf(id), view, 'outline');
      const face = shapes.find(({ part }) => part === 'head')?.contours[0] ?? [];
      const isIn = (at: Point): boolean => isDeepIn(at, face, IN_THE_FACE * line);
      expect(strokes.filter(({ part, points }) => part === 'torso' && points.some(isIn))).toEqual([]);
    });

  /** In degrees, the widest opening of a line that goes all the way round. */
  const OPEN = 20;

  test.each([['setu-bandhasana', 'three-quarter'], ['marichyasana-c', 'back'], ['malasana', 'back'], ['dhanurasana', 'back'], ['balasana', 'top']] as const)(
    'has a whole line round it: %s from %s', (id, view) => {
      const points = outlinePicture(poseOf(id), view, 'outline').head.flatMap(([from]) => [from]);
      const [x, y] = [0, 1].map((axis) => (Math.min(...points.map((at) => at[axis] as number)) + Math.max(...points.map((at) => at[axis] as number))) / 2) as [number, number];
      const turns = points.map((at) => (Math.atan2(at[1] - y, at[0] - x) * 180) / Math.PI).sort((a, b) => a - b);
      const gaps = turns.map((turn, i) => (turns[i + 1] ?? (turns[0] as number) + 360) - turn);
      expect(Math.max(...gaps)).toBeLessThan(OPEN);
    });
});

describe('the line round the head', () => {
  const pictureOf = (id: string, style: 'outline' | 'anatomy'): string =>
    renderSvg(poseOf(id), { style, camera: 'front', width: 1000, height: 1000 });
  const tagOf = (svg: string, name: string): string => new RegExp(`<path[^>]*${name}[^>]*>`).exec(svg)?.[0] ?? '';

  const areaOf = (points: readonly Point[]): number => points.reduce((sum, [x, y], i) => {
    const [nextX, nextY] = points[(i + 1) % points.length] as Point;
    return sum + (x * nextY - nextX * y) / 2;
  }, 0);

  /** The mark goes round twice, outside and inside, so what it covers is the band between the two. */
  test.each(['outline', 'anatomy'] as const)('is as wide as that of the body in %s', (style) => {
    const svg = pictureOf('tadasana', style);
    const [mark = []] = pathContours(/ d="([^"]*)"/.exec(tagOf(svg, 'data-part="head-rim"'))?.[1] ?? '');
    const width = Math.abs(areaOf(mark)) / (lengthOf(mark) / 2);
    const line = Number(/ stroke-width="([^"]*)"/.exec(tagOf(svg, 'data-part="torso"'))?.[1]);
    expect(width / line).toBeGreaterThan(0.9);
    expect(width / line).toBeLessThan(1.1);
  });

  test('goes under the lines of the arms that cut it', () => {
    const svg = pictureOf('vrksasana', 'outline');
    const rim = svg.indexOf('data-part="head-rim"');
    for (const bone of ['upperArmL', 'upperArmR']) {
      expect(svg.indexOf(tagOf(svg, `data-bone="${bone}"[^>]*stroke-width`)), bone).toBeGreaterThan(rim);
    }
  });
});
