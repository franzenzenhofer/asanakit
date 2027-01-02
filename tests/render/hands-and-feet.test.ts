/** A filled body leaves out what is too small to be seen, and of a hand or a foot less is enough: many an asana is about what they hold. */
import { expect, test } from 'vitest';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import { type CameraInput, type PoseSpec, renderSvg, type Skeleton, solvePose, STYLES } from '@franzenzenhofer/asanakit-engine';
import { asanasFor } from '../sample.js';
import { breathe } from './breathe.js';
import type { Point } from './path-points.js';
import { unitsPerStature } from './picture-scale.js';
import { isFilled, type Paths, pathsIn, sharedPlaces } from './shapes.js';

const { poses } = bundledLibrary();
const looked = asanasFor(import.meta.url);
const TIPS = ['handL', 'handR', 'footL', 'footR'];
const GAP = STYLES.solid.figure.occlusionGap;

const pathsOf = (pose: PoseSpec, camera: CameraInput, skeleton: Skeleton, occlusionGap: number): Paths =>
  pathsIn(renderSvg({ ...pose, props: [], annotations: [] }, { style: 'solid', camera, skeleton, styleOverride: { figure: { occlusionGap } } }));

/** In statures: what is not twice as wide is a strip along the edge of something, and nobody knows it for a hand. */
const WIDE = 0.006;

/** How much of a part could be the middle of something wide, if the gap beside all that is drawn later were half as wide: in squares of a stature. */
const openOf = (tip: string, whole: Paths, drawn: Paths, unit: number): number => {
  const step = (GAP * unit) / 5;
  const own = whole.get(tip) ?? [];
  const order = [...whole.keys()];
  const fronts = order.slice(order.indexOf(tip) + 1).filter((part) => drawn.get(part)?.length !== 0).map((part) => whole.get(part) ?? []);
  const isCovered = (place: Point): boolean => fronts.some((front) => isFilled(front, place));
  const open = sharedPlaces(own, own, step).filter((place) => !isCovered(place));
  const isWide = ([x, y]: Point): boolean => Array.from({ length: 12 }, (_, i): Point => [Math.cos((i * Math.PI) / 6), Math.sin((i * Math.PI) / 6)])
    .every(([across, down]) => {
      const at = (far: number): Point => [x + across * far * unit, y + down * far * unit];
      return isFilled(own, at(WIDE)) && !isCovered(at(WIDE)) && !isCovered(at(WIDE + GAP / 2));
    });
  return (open.filter(isWide).length * step ** 2) / unit ** 2;
};

test.each<CameraInput>([{ azimuth: 0, elevation: 30 }, 'top'])('the soles of baddha-konasana meet under the hands, seen from %j', (camera) => {
  const pose = poses.get('baddha-konasana') as PoseSpec;
  const drawn = pathsOf(pose, camera, solvePose(pose), GAP);
  for (const foot of ['footL', 'footR']) expect(drawn.get(foot)?.length, foot).toBeGreaterThan(0);
});

/** In squares of a stature, a seventh of a hand that is seen from the side. */
const SEEN = 0.0004;

test.each<CameraInput | 'own'>(['own', 'front', 'back', 'left', 'right', 'three-quarter', 'top'])('no hand and no foot that is large enough to be seen is left out, from %j', async (view) => {
  const found: string[] = [];
  for (const pose of looked) {
    const camera = view === 'own' ? pose.camera : view;
    const skeleton = solvePose(pose);
    const drawn = pathsOf(pose, camera, skeleton, GAP);
    const gone = TIPS.filter((tip) => drawn.get(tip)?.length === 0);
    if (gone.length === 0) continue;
    const whole = pathsOf(pose, camera, skeleton, 0);
    const unit = unitsPerStature({ ...pose, props: [], annotations: [] }, { style: 'solid', camera }, skeleton);
    for (const tip of gone) {
      const open = openOf(tip, whole, drawn, unit);
      if (open > SEEN) found.push(`${pose.id} ${tip}: ${open.toFixed(5)}`);
    }
    await breathe();
  }
  expect(found).toEqual([]);
});

test.each([['supta-padangusthasana', 'forearmL', 'handL'], ['upavistha-konasana', 'shinL', 'footL'], ['upavistha-konasana', 'shinR', 'footR']])(
  'in %s the %s is drawn as far as its %s, which would hang in the air without it', (id, limb, tip) => {
    const pose = poses.get(id) as PoseSpec;
    const drawn = pathsOf(pose, pose.camera, solvePose(pose), GAP);
    for (const part of [limb, tip]) expect(drawn.get(part)?.length, part).toBeGreaterThan(0);
  });
