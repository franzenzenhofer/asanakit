/** The mat is drawn by hand in one movement, and the pen comes back to where it began: paint poured on the mat stays on it. */
import { PNG } from 'pngjs';
import { expect, test } from 'vitest';
import { renderPng } from '@franzenzenhofer/asanakit';
import { type CameraInput, completePose, renderSvg, STYLE_IDS, type StyleId } from '@franzenzenhofer/asanakit-engine';

const PICTURE = 500;
/** Large enough that the pen, which presses lightly after a sharp corner, still covers whole pixels there. */
const PIXELS = 1500;
const INK = 200;

/** The mat alone, with nobody on it, because a filled body interrupts its line: as a grid of pixels that have ink or not. */
const inkOfMat = (camera: CameraInput, style: StyleId): boolean[] => {
  const pose = completePose({ asanakit: 4, kind: 'pose', id: 't', name: 'T', props: [{ type: 'mat', at: [1.2, 0] }] });
  const mat = /<path data-prop="mat"[^>]*>/.exec(renderSvg(pose, { camera, style, width: PICTURE, height: PICTURE }))?.[0];
  if (mat === undefined) throw new Error('No mat is drawn');
  const size = `width="${PICTURE}" height="${PICTURE}"`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${PICTURE} ${PICTURE}"><rect ${size} fill="#fff"/>${mat}</svg>`;
  const { data } = PNG.sync.read(renderPng(svg, { width: PIXELS }));
  return Array.from({ length: PIXELS * PIXELS }, (_, i) => (data[i * 4] ?? 0) < INK);
};

const isAtEdge = (at: number): boolean => {
  const [x, y] = [at % PIXELS, Math.floor(at / PIXELS)];
  return x === 0 || y === 0 || x === PIXELS - 1 || y === PIXELS - 1;
};

/** The middle between the outermost inked pixels. A mat is the same on both sides of its middle, so this is on the mat. */
const middleOf = (ink: readonly boolean[]): number => {
  const rows = Array.from({ length: PIXELS }, (_, y) => y).filter((y) => ink.slice(y * PIXELS, (y + 1) * PIXELS).includes(true));
  const columns = Array.from({ length: PIXELS }, (_, x) => x).filter((x) => rows.some((y) => ink[y * PIXELS + x]));
  const middle = (values: readonly number[]): number => Math.round(((values[0] ?? 0) + (values.at(-1) ?? 0)) / 2);
  return middle(rows) * PIXELS + middle(columns);
};

const leaksOut = (ink: readonly boolean[]): boolean => {
  const reached = new Uint8Array(ink.length);
  const front = [middleOf(ink)];
  for (let at = front.pop(); at !== undefined; at = front.pop()) {
    if (isAtEdge(at)) return true;
    for (const next of [at - 1, at + 1, at - PIXELS, at + PIXELS]) {
      if (ink[next] === true || reached[next] === 1) continue;
      reached[next] = 1;
      front.push(next);
    }
  }
  return false;
};

const CAMERAS = ['top', { azimuth: 35, elevation: 30 }, { azimuth: -140, elevation: 35 }] as const;

test.each(CAMERAS)('the mat is a closed outline, seen from %o', (camera) => {
  for (const style of STYLE_IDS) expect(leaksOut(inkOfMat(camera, style)), style).toBe(false);
});
