/**
 * No limb is missing in a filled body. The review of 2027-01-01 found thirty figures without an arm, a leg, a hand or a foot that the outlined
 * body shows (`docs/roadmap/research-2027-01/drawing.md`, group 1). `remainders.test.ts` asks the same of every pose in general.
 */
import { describe, expect, test } from 'vitest';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import { type CameraInput, type PoseSpec, renderSvg } from '@franzenzenhofer/asanakit-engine';
import { pathContours } from './path-points.js';

/** Each with the parts that were gone, or of which less than half was there. */
const LOST: readonly (readonly [id: string, camera: CameraInput | null, parts: readonly string[]])[] = [
  ['ustrasana', 'back', ['thighL', 'thighR']],
  ['parsvottanasana', 'back', ['upperArmL', 'upperArmR', 'forearmL', 'forearmR']],
  ['urdhva-dhanurasana', 'back', ['shinL', 'shinR']],
  ['supta-padangusthasana', 'back', ['shinR']],
  ['baddha-padmasana', null, ['forearmL', 'forearmR']],
  ['anjaneyasana', null, ['upperArmL', 'forearmL']],
  ['hanumanasana', null, ['upperArmL', 'forearmL']],
  ['high-lunge', null, ['upperArmL', 'forearmL']],
  ['janu-sirsasana-a', null, ['shinL', 'footL', 'handL']],
  ['uttanasana', null, ['thighL', 'shinL', 'shinR', 'footR']],
  ['halasana', 'three-quarter', ['shinL', 'forearmL', 'handL']],
  ['utthita-trikonasana', 'side', ['shinR', 'footR']],
  ['astavakrasana', 'side', ['handL']],
  ['marichyasana-c', 'back', ['handR', 'forearmL']],
  ['lolasana', null, ['upperArmL', 'forearmL', 'handL']],
  ['yoga-mudra', null, ['forearmR', 'handR']],
  ['ustrasana', 'three-quarter', ['forearmL', 'handL']],
  ['urdhva-dhanurasana', 'front', ['upperArmL', 'forearmL', 'upperArmR', 'forearmR']],
  ['ardha-matsyendrasana', 'front', ['upperArmR']],
  ['baddha-utthita-parsvakonasana', 'side', ['forearmR', 'handR']],
  ['janu-sirsasana-b', null, ['shinL', 'footL']],
  ['garudasana', 'front', ['footR', 'handR']],
  ['parsva-bakasana', null, ['shinR']],
  ['paschimottanasana', null, ['shinL']],
  ['jathara-parivartanasana', null, ['shinL']],
  ['upavistha-konasana', null, ['shinL', 'shinR']],
  ['supta-gomukhasana', null, ['handR']],
];

/** How far each part reaches across the picture. */
const reachOf = (pose: PoseSpec, camera: CameraInput, occlusionGap?: number): Map<string, number> => {
  const svg = renderSvg(pose, { style: 'solid', camera, width: 900, height: 900, ...(occlusionGap === undefined ? {} : { styleOverride: { figure: { occlusionGap } } }) });
  return new Map([...svg.matchAll(/<path data-bone="(\w+)"[^>]* d="([^"]*)"/g)].map(([, part = '', d = '']) => {
    const points = d === '' ? [] : pathContours(d).flat();
    const [xs, ys] = [points.map(([x]) => x), points.map(([, y]) => y)];
    return [part, points.length === 0 ? 0 : Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys))];
  }));
};

describe('a limb that is not hidden', () => {
  test.each(LOST)('%s from %j shows %j', (id, camera, parts) => {
    const pose = bundledLibrary().poses.get(id) as PoseSpec;
    const [drawn, whole] = [reachOf(pose, camera ?? pose.camera), reachOf(pose, camera ?? pose.camera, 0)];
    const shares = Object.fromEntries(parts.map((part) => [part, (drawn.get(part) as number) / (whole.get(part) as number)]));
    expect(Object.entries(shares).filter(([, share]) => share < 0.2)).toEqual([]);
  });
});
