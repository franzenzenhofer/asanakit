/** What the tests of the outline measure in a finished picture: its lines, its papers, and the whole shape of every part. */
import { type CameraInput, type PoseSpec, type RenderOptions, renderSvg, type StyleId } from '@franzenzenhofer/asanakit-engine';
import { once } from './once.js';
import { pathContours, type Point, windingAt } from './path-points.js';

export type Segment = readonly [Point, Point];

/** One stroke of the pen, of a limb or of the trunk. */
export interface Stroke {
  readonly part: string;
  readonly points: readonly Point[];
}

interface Shape {
  readonly part: string;
  readonly contours: readonly (readonly Point[])[];
}

export interface OutlinePicture {
  /** The width of a line. */
  readonly line: number;
  readonly strokes: readonly Stroke[];
  /** The line round the head. */
  readonly head: readonly Segment[];
  /** The edge of the head, all the way round and also where something hides it. */
  readonly face: readonly Point[];
  /** The convex pieces of paper under all lines, and that of the head. */
  readonly papers: readonly (readonly Point[])[];
  /** Every limb, the trunk and the head as a whole, also where something hides them. */
  readonly shapes: readonly Shape[];
}

const SIZE = 1000;

const numberIn = (tag: string, name: string): number => Number(new RegExp(` ${name}="([^"]+)"`).exec(tag)?.[1]);
const pathIn = (tag: string): readonly (readonly Point[])[] => {
  const d = / d="([^"]*)"/.exec(tag)?.[1] ?? '';
  return d === '' ? [] : pathContours(d);
};

const partOf = (tag: string): string | undefined => / data-bone="(\w+)"/.exec(tag)?.[1] ?? / data-part="([\w-]+)"/.exec(tag)?.[1];

const closed = (points: readonly Point[]): readonly Point[] => [...points, points[0] as Point];

export const segmentsOf = (points: readonly Point[]): Segment[] => points.slice(1).map((to, i) => [points[i] as Point, to]);

/** A stroke that comes back to where it began has no end. */
const strokesIn = (tag: string): Stroke[] => {
  const d = / d="([^"]*)"/.exec(tag)?.[1] ?? '';
  return pathIn(tag).map((points, i) => ({ part: partOf(tag) ?? '', points: d.split(/(?=M)/)[i]?.endsWith('Z') === true ? closed(points) : points }));
};

const tagsIn = (svg: string): string[] => [...svg.matchAll(/<path [^>]*>/g)].map(([tag]) => tag);

export const outlinePicture = once((pose: PoseSpec, camera: CameraInput, style: StyleId): OutlinePicture => {
  const bare: PoseSpec = { ...pose, props: [], annotations: [] };
  const options: RenderOptions = { camera, style, width: SIZE, height: SIZE };
  const tags = tagsIn(renderSvg(bare, options));
  const isLine = (tag: string): boolean => / data-bone="/.test(tag) || / data-part="torso"/.test(tag);
  const lines = tags.filter(isLine);
  const whole = tagsIn(renderSvg(bare, { ...options, styleOverride: { figure: { body: 'solid', occlusionGap: 0 } } }));
  return {
    line: numberIn(lines[0] ?? '', 'stroke-width'),
    strokes: lines.flatMap(strokesIn),
    head: tags.filter((tag) => tag.includes('"head-rim"')).flatMap((tag) => pathIn(tag).flatMap((points) => segmentsOf(closed(points)))),
    face: tags.filter((tag) => tag.includes('data-part="head"')).flatMap(pathIn)[0] ?? [],
    papers: tags.filter((tag) => /data-part="(?:limb-inside|torso-inside|head)"/.test(tag)).flatMap(pathIn),
    shapes: whole.filter((tag) => isLine(tag) || tag.includes('data-part="head"')).map((tag) => ({ part: partOf(tag) ?? '', contours: pathIn(tag) })),
  };
});

export const between = ([ax, ay]: Point, [bx, by]: Point, share: number): Point => [ax + (bx - ax) * share, ay + (by - ay) * share];

export const lengthOf = (points: readonly Point[]): number =>
  segmentsOf(points).reduce((sum, [[ax, ay], [bx, by]]) => sum + Math.hypot(bx - ax, by - ay), 0);

const distanceTo = ([x, y]: Point, [[ax, ay], [bx, by]]: Segment): number => {
  const [dx, dy] = [bx - ax, by - ay];
  const share = Math.min(Math.max(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0), 1);
  return Math.hypot(ax + dx * share - x, ay + dy * share - y);
};

/** Whether one of these segments comes as near to a place as this. */
export const isNear = (place: Point, segments: readonly Segment[], within: number): boolean => {
  const [x, y] = place;
  return segments.some((segment) => {
    const [[ax, ay], [bx, by]] = segment;
    return Math.min(ax, bx) - within <= x && Math.max(ax, bx) + within >= x && Math.min(ay, by) - within <= y && Math.max(ay, by) + within >= y
      && distanceTo(place, segment) <= within;
  });
};

/** Whether a place is inside an outline and at least this far from its edge. */
export const isDeepIn = (place: Point, outline: readonly Point[], depth: number): boolean =>
  windingAt([outline], place) !== 0 && !isNear(place, segmentsOf(closed(outline)), depth);
