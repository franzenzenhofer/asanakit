/** Where the neck meets the head in an outlined body: one skin, lines of one width, and no end of a line that looks out. */
import { describe, expect, test } from 'vitest';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import { type CameraInput, type PoseSpec, renderSvg } from '@franzenzenhofer/asanakit-engine';
import { asanasFor } from '../sample.js';
import { breathe } from './breathe.js';
import { between, isDeepIn, isNear, lengthOf, type OutlinePicture, outlinePicture, segmentsOf } from './contour-lines.js';
import { pathContours, type Point, windingAt } from './path-points.js';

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

  test.each([['setu-bandhasana', 'three-quarter'], ['marichyasana-c', 'back'], ['malasana', 'back'], ['balasana', 'top']] as const)(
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

/** Places round the head, in steps of a tenth of a line. */
const roundTheHead = ({ face, line }: OutlinePicture): Point[] =>
  segmentsOf(face).flatMap(([from, to]) => {
    const count = Math.max(Math.ceil(lengthOf([from, to]) / (0.1 * line)), 1);
    return Array.from({ length: count }, (_, i) => between(from, to, i / count));
  });

/** In steps: a line ends in half a disc, so its last point lies this far before the end of its ink. */
const CAP = 5;

/** Where the line round the head ends and no other line is there to take over. In line widths, as near as this is there. */
const openEnds = (picture: OutlinePicture, within: number): Point[] => {
  const [ring, ink] = [roundTheHead(picture), [picture.head.flatMap((segment) => [...segment])]];
  const isInked = ring.map((place) => windingAt(ink, place) !== 0);
  const lines = picture.strokes.flatMap(({ points }) => segmentsOf(points));
  const at = (i: number): number => (i + ring.length) % ring.length;
  return ring.flatMap((_, i) => {
    if (isInked[i] !== true) return [];
    const ends = [...(isInked[at(i + 1)] === true ? [] : [at(i - CAP)]), ...(isInked[at(i - 1)] === true ? [] : [at(i + CAP)])];
    return ends.map((end) => ring[end] as Point).filter((place) => !isNear(place, lines, within * picture.line));
  });
};

describe('where a shoulder lies before the face', () => {
  const poses = asanasFor(import.meta.url);
  const CAMERAS: readonly CameraInput[] = ['left', 'right', 'three-quarter'];
  const VIEWS = [
    ['its own camera', (pose: PoseSpec) => pose.camera] as const,
    ...CAMERAS.map((camera) => [JSON.stringify(camera), (): CameraInput => camera] as const),
  ];

  test.each(VIEWS)('the line round the head ends at a line, and not in the open, in every bundled pose seen from %s', async (_, cameraOf) => {
    const found: string[] = [];
    for (const pose of poses) {
      if (openEnds(outlinePicture(pose, cameraOf(pose), 'outline'), 1.3).length > 0) found.push(pose.id);
      await breathe();
    }
    expect(found).toEqual([]);
  });
});
