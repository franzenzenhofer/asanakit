/**
 * Measures a drawn figure the way an eye does: in the pixels, not in the SVG.
 *
 * How the renderer builds a limb or a head may change; what a reader sees on the
 * paper may not. So nothing here knows a path, a layer or an attribute.
 */
import { PNG } from 'pngjs';
import { renderPng } from '@franzenzenhofer/asanakit';
import { type CameraInput, type PoseSpec, renderSheet, renderSvg, solvePose } from '@franzenzenhofer/asanakit-engine';

/** A stretch of ink along one row or one column, in pixels. `end` is the first pixel after it. */
export interface Run {
  readonly start: number;
  readonly end: number;
  /** The lightness in its middle: 0 is black, 1 is white. */
  readonly tone: number;
}

/** Everything darker than this is a line. The faint shade on the back of the head (0.85) is not one. */
export const LINE = 0.8;

const pixelsOf = (svg: string): PNG => PNG.sync.read(renderPng(svg));

const toneAt = ({ data, width }: PNG, x: number, y: number): number => {
  const at = (y * width + x) * 4;
  // The weights of Rec. 709.
  return (0.2126 * (data[at] ?? 0) + 0.7152 * (data[at + 1] ?? 0) + 0.0722 * (data[at + 2] ?? 0)) / 255;
};

const runsOf = (tones: readonly number[]): Run[] => {
  const isInk = (i: number): boolean => (tones[i] ?? 1) < LINE;
  const starts = tones.flatMap((_, i) => (isInk(i) && !isInk(i - 1) ? [i] : []));
  return starts.map((start) => {
    let end = start;
    while (isInk(end)) end += 1;
    return { start, end, tone: tones[Math.floor((start + end) / 2)] ?? 1 };
  });
};

export interface Figure {
  /** The body height of the upright figure, in pixels. */
  readonly stature: number;
  /** The first row with ink: the crown of a standing figure whose arms hang. */
  readonly top: number;
  /** The row at a height in the world: 0 is the floor. */
  readonly row: (height: number) => number;
  /** The lines a level row crosses, from left to right. */
  readonly across: (y: number) => readonly Run[];
  /** The lines each column of the picture crosses, from the top down. */
  readonly columns: () => readonly (readonly Run[])[];
  readonly tone: (x: number, y: number) => number;
}

/** Large enough that a pen line is 16 pixels wide, small enough that a slow machine draws it at once. */
const SIZE = 1400;
const upTo = (count: number): number[] => Array.from({ length: count }, (_, i) => i);

/**
 * A pose that stands on its mat, in the default style. The camera must be at eye level: only
 * there is a height in the world a height in the picture.
 */
export const figureOf = (pose: PoseSpec, camera: CameraInput): Figure => {
  const picture = pixelsOf(renderSvg(pose, { camera, width: SIZE, height: SIZE }));
  const tone = (x: number, y: number): number => toneAt(picture, x, y);
  const across = (y: number): Run[] => runsOf(upTo(SIZE).map((x) => tone(x, y)));

  // Looked for from both ends, so the many rows between them are never read.
  const rows = upTo(SIZE);
  const isInked = (y: number): boolean => rows.some((x) => tone(x, y) < LINE);
  const [top, bottom] = [rows.find(isInked), rows.findLast(isInked)];
  if (top === undefined || bottom === undefined) throw new Error(`Nothing is drawn of ${pose.id}`);
  const stature = (bottom - top) / solvePose(pose).height;

  return {
    stature,
    top,
    row: (height) => Math.round(bottom - height * stature),
    across,
    columns: () => upTo(SIZE).map((x) => runsOf(upTo(SIZE).map((y) => tone(x, y)))),
    tone,
  };
};

const CELL = 400;
const COLUMNS = 4;

/** A colour no style uses. Where it shows up, a left limb is in sight. */
const MARKER = '#ff0000';

/** Pure or faded, the marker keeps full red; on anything dark it loses it. */
const isMarker = ({ data }: PNG, at: number): boolean => data[at] === 255 && (data[at + 1] ?? 0) < 200;

/** Inside a line, not on its soft edge: the pixels around it have the same colour. */
const isInside = (picture: PNG, at: number): boolean =>
  [-4, 4, -4 * picture.width, 4 * picture.width].every(
    (step) => isMarker(picture, at + step) && picture.data[at + step + 1] === picture.data[at + 1],
  );

/**
 * The lightness of every pixel in which the left arm or leg of a figure is in sight, by pose.
 * A second sheet with the left side in a marker colour says where that is.
 */
export const leftSideTones = (poses: readonly PoseSpec[], camera: CameraInput): ReadonlyMap<string, readonly number[]> => {
  const options = { camera, columns: COLUMNS, cellWidth: CELL, cellHeight: CELL, title: false };
  const real = pixelsOf(renderSheet(poses, options));
  const marked = pixelsOf(renderSheet(poses, { ...options, styleOverride: { figure: { strokeLeft: MARKER } } }));

  const tones = new Map(poses.map((pose) => [pose.id, [] as number[]]));
  for (let y = 1; y < real.height - 1; y += 1) {
    for (let x = 1; x < real.width - 1; x += 1) {
      const at = (y * real.width + x) * 4;
      if (!isMarker(marked, at) || !isInside(marked, at)) continue;
      const pose = poses[Math.floor(y / CELL) * COLUMNS + Math.floor(x / CELL)];
      if (pose !== undefined) tones.get(pose.id)?.push(toneAt(real, x, y));
    }
  }
  return tones;
};
