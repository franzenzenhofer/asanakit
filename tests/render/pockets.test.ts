/**
 * In a filled body a place that the body covers is ink or it is the gap beside a part that is drawn. Paper farther from all ink than that
 * is a hole: something was cut out for a part of which nothing is drawn there.
 */
import { PNG } from 'pngjs';
import { expect, test } from 'vitest';
import { bundledLibrary, renderPng } from '@franzenzenhofer/asanakit';
import { type CameraInput, type PoseSpec, renderSvg, STYLES } from '@franzenzenhofer/asanakit-engine';
import { unitsPerStature } from './picture-scale.js';

const SIZE = 500;
const SOLID = { style: 'solid', width: SIZE, height: SIZE } as const;

const inkIn = (pose: PoseSpec, camera: CameraInput, figure: { occlusionGap?: number }): boolean[] => {
  const { data } = PNG.sync.read(renderPng(renderSvg(pose, { ...SOLID, camera, styleOverride: { figure } }), { width: SIZE }));
  return Array.from({ length: SIZE ** 2 }, (_, i) => (data[i * 4] ?? 255) < 200);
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

test.each<[id: string, CameraInput]>([
  ['garbha-pindasana', { azimuth: 0, elevation: 30 }], ['kukkutasana', 'front'],
])('%s has no hole where an elbow between the legs is left out', (id, camera) => {
  expect(holesIn(poses.get(id) as PoseSpec, camera)).toBe(0);
});
