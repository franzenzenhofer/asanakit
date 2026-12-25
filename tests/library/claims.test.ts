import { readFile } from 'node:fs/promises';
import { expect, test } from 'vitest';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import { validatePose, type PoseSpec } from '@franzenzenhofer/asanakit-engine';

/** What the bundled poses claim under `expect`, held against their figures. The claims are from docs/library/references.md. */

const poses = [...bundledLibrary().poses.values()];

const idsOf = (chosen: readonly PoseSpec[]): string[] => chosen.map(({ id }) => id).sort();

const breaksAClaim = (pose: PoseSpec): boolean => validatePose(pose).some(({ code }) => code.startsWith('expect-'));

/** Upright on both feet: nothing touches, holds, turns or stands wide. */
test('every bundled pose but tadasana says what makes it this asana', () => {
  expect(idsOf(poses.filter((pose) => pose.expect.length === 0))).toEqual(['tadasana']);
});

/** Until E6-11 the list holds the poses that are not repaired yet. Then the list goes and this expects none. */
test('exactly the poses of known-wrong.json break a claim, in the order of the alphabet', async () => {
  const list = await readFile(new URL('../../packages/library/poses/known-wrong.json', import.meta.url), 'utf8');
  expect(idsOf(poses.filter(breaksAClaim))).toEqual(JSON.parse(list));
});
