/**
 * In a filled body a place that the body covers is ink or it is the gap beside a part that is drawn. Paper farther from all ink than that
 * is a hole: something was cut out for a part of which nothing is drawn there. And no gap leaves a spike of the body beside a limb.
 */
import { PNG } from 'pngjs';
import { expect, test } from 'vitest';
import { bundledLibrary, renderPng } from '@franzenzenhofer/asanakit';
import { type CameraInput, type PoseSpec, renderSvg, STYLES } from '@franzenzenhofer/asanakit-engine';
import { unitsPerStature } from './picture-scale.js';

const SIZE = 500;
const SOLID = { style: 'solid', width: SIZE, height: SIZE } as const;

/** Everything, or only what has the dark tone of the right side and the trunk. */
const LIGHTEST = { all: 200, dark: 40 } as const;

const inkIn = (pose: PoseSpec, camera: CameraInput, figure: { occlusionGap?: number }, tone: keyof typeof LIGHTEST = 'all'): boolean[] => {
  const { data } = PNG.sync.read(renderPng(renderSvg(pose, { ...SOLID, camera, styleOverride: { figure } }), { width: SIZE }));
  return Array.from({ length: SIZE ** 2 }, (_, i) => (data[i * 4] ?? 255) < LIGHTEST[tone]);
};

const around = (radius: number): number[] => {
  const reach = Math.floor(radius);
  const all = Array.from({ length: 2 * reach + 1 }, (_, i) => i - reach);
  return all.flatMap((y) => all.filter((x) => Math.hypot(x, y) <= radius).map((x) => y * SIZE + x));
};

/** In gaps: as far from all ink may paper be where gaps meet, and where a strip too narrow to be read was left out between two of them. */
const FARTHEST = 2;

/** How much of the body is a hole, in squares of a gap. */
const holesIn = (own: PoseSpec, camera: CameraInput): number => {
  const pose = { ...own, props: [], annotations: [] };
  const gap = STYLES.solid.figure.occlusionGap * unitsPerStature(pose, { ...SOLID, camera });
  const [whole, drawn] = [inkIn(pose, camera, { occlusionGap: 0 }), inkIn(pose, camera, {})];
  const steps = around(FARTHEST * gap);
  return whole.filter((isInk, at) => isInk && drawn[at] === false && steps.every((step) => drawn[at + step] !== true)).length / gap ** 2;
};

const poses = bundledLibrary().poses;

// In kukkutasana two splinters of the hip look out between an arm and a foot, and they hang on nothing.
test.each<[id: string, CameraInput, most: number]>([
  ['garbha-pindasana', { azimuth: 0, elevation: 30 }, 0], ['kukkutasana', 'front', 17],
])('%s has no hole where an elbow between the legs is left out', (id, camera, most) => {
  expect(holesIn(poses.get(id) as PoseSpec, camera)).toBeLessThanOrEqual(most);
});

/** How much of the body within a gap of its edge is not drawn, in squares of a gap. A gap that opens to the outside takes about one. */
const edgeLost = (own: PoseSpec, camera: CameraInput): number => {
  const pose = { ...own, props: [], annotations: [] };
  const gap = STYLES.solid.figure.occlusionGap * unitsPerStature(pose, { ...SOLID, camera });
  const [whole, drawn] = [inkIn(pose, camera, { occlusionGap: 0 }, 'dark'), inkIn(pose, camera, {}, 'dark')];
  const steps = around(gap);
  return whole.filter((isInk, at) => isInk && drawn[at] === false && steps.some((step) => whole[at + step] === false)).length / gap ** 2;
};

test.each([
  ['chaturanga-dandasana', 15], ['urdhva-mukha-svanasana', 9.8], ['salamba-bhujangasana', 8.5], ['uttana-shishosana', 10],
])('%s has a trunk that goes on along the arm, and no spike beside it', (id, most) => {
  expect(edgeLost(poses.get(id) as PoseSpec, 'side')).toBeLessThan(most);
});

test('of a shin behind an arm no spike is left beside the arm', () => {
  const pose = poses.get('parivrtta-parsvakonasana') as PoseSpec;
  const shin = (gap: object): string | undefined => / data-bone="shinR"[^>]* d="([^"]*)"/.exec(renderSvg(pose, { ...SOLID, camera: 'side', styleOverride: { figure: gap } }))?.[1];
  expect(shin({ occlusionGap: 0 })).toMatch(/^M/);
  expect(shin({}) ?? '').toBe('');
});
