/**
 * The trunk and the head of a filled body are whole: the arch between the thighs grows out of the trunk without a slit, and the shade on the back of
 * the head is a shade and no loose patch. It is measured in the paths as they are printed.
 */
import { describe, expect, test } from 'vitest';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import { type CameraInput, type PoseSpec, projectLandmarks, renderSvg } from '@franzenzenhofer/asanakit-engine';
import { asanasFor } from '../sample.js';
import { breathe } from './breathe.js';
import type { Point } from './path-points.js';
import { unitsPerStature } from './picture-scale.js';
import { boxOf, isFilled, type Paths, pathsIn } from './shapes.js';

const VIEWS = ['default', 'front', 'back', 'side', 'three-quarter'] as const;
const poses = asanasFor(import.meta.url);
const cameraOf = (pose: PoseSpec, view: (typeof VIEWS)[number]): CameraInput => (view === 'default' ? pose.camera : view);

/** Places across a head, and a smaller share of it is a patch and not the back of a head. */
const ACROSS = 60;
const LEAST = 0.05;

/** What is seen of the shade, as the number of every place of a grid over the head, and whether something lies over a part of the head. */
const shadeIn = (paths: Paths): { readonly seen: Set<number>; readonly isCut: boolean; readonly head: number } => {
  const [head, shade] = [paths.get('head') ?? [], paths.get('occiput') ?? []];
  const { left, top, right, bottom } = boxOf(head);
  const names = [...paths.keys()];
  const over = [...paths].filter(([name]) => names.indexOf(name) > names.indexOf('occiput')).map(([, shape]) => shape);
  const seen = new Set<number>();
  let [isCut, size] = [false, 0];
  for (let i = 0; i < ACROSS ** 2; i += 1) {
    const place: Point = [left + (((i % ACROSS) + 0.5) * (right - left)) / ACROSS, top + ((Math.floor(i / ACROSS) + 0.5) * (bottom - top)) / ACROSS];
    if (!isFilled(head, place)) continue;
    size += 1;
    const isHidden = over.some((shape) => isFilled(shape, place));
    isCut = isCut || isHidden;
    if (!isHidden && isFilled(shade, place)) seen.add(i);
  }
  return { seen, isCut, head: size };
};

/** How many places each piece has that hangs together. */
const piecesOf = (places: ReadonlySet<number>): number[] => {
  const left = new Set(places);
  return [...places].flatMap((first) => {
    if (!left.delete(first)) return [];
    const piece = [first];
    for (const at of piece) piece.push(...[at - 1, at + 1, at - ACROSS, at + ACROSS].filter((next) => left.delete(next)));
    return [piece.length];
  });
};

describe('the shade of a filled head', () => {
  test.each(VIEWS)('from %s is never a loose patch', async (view) => {
    const patches: string[] = [];
    for (const pose of poses) {
      await breathe();
      const { seen, isCut, head } = shadeIn(pathsIn(renderSvg(pose, { style: 'solid', camera: cameraOf(pose, view) })));
      // A few places are left over where a piece has a narrow neck.
      const small = isCut ? piecesOf(seen).filter((size) => size > 8 && size < LEAST * head) : [];
      if (small.length > 0) patches.push(`${pose.id} ${small.join()} of ${head}`);
    }
    expect(patches).toEqual([]);
  });
});

/** In statures: how far below the middle of the hips is looked, and how far the places are apart. */
const DEEP = 0.07;
const STEP = 0.0005;

describe('the arch between the thighs', () => {
  const SEEN = [['tadasana', 'front'], ['urdhva-hastasana', 'front'], ['sukhasana', 'default'], ['parsva-sukhasana', 'default'], ['supta-virasana', 'default']] as const;

  test.each(SEEN)('of %s from %s has no slit to the trunk', (id, view) => {
    const pose = { ...(bundledLibrary().poses.get(id) as PoseSpec), props: [] };
    const options = { style: 'solid', camera: cameraOf(pose, view) } as const;
    const paths = pathsIn(renderSvg(pose, options));
    const body = ['torso', 'thighL', 'thighLCap', 'thighR'].map((part) => paths.get(part) ?? []);
    const { hipJointL, hipJointR } = projectLandmarks(pose, options);
    const unit = unitsPerStature(pose, options);
    const slits = Array.from({ length: 60 }, (_, i) => (i + 1) / 61).filter((share) => {
      const [x, y] = [hipJointR.x + (hipJointL.x - hipJointR.x) * share, hipJointR.y + (hipJointL.y - hipJointR.y) * share];
      const column = Array.from({ length: DEEP / STEP }, (_, k) => body.some((shape) => isFilled(shape, [x, y + k * STEP * unit])));
      return column.some((isInk, k) => isInk && column[k - 1] === false);
    });
    // At the one place where the arch begins two edges meet.
    expect(slits.length, slits.join(' ')).toBeLessThanOrEqual(1);
  });
});
