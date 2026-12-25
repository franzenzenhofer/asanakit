import { expect, test } from 'vitest';
import { goldenPoses } from '../../scripts/golden.js';
import { changesOf, describeChanges, readSkeletons, solveSkeletons } from '../../scripts/golden-skeletons.js';

/** Only compares. `npm run golden:update` is the one way to rewrite the stored file. */
test('every yoga pose solves to its stored landmarks, as authored and mirrored', async () => {
  const changes = changesOf(await readSkeletons(), solveSkeletons(await goldenPoses()));
  if (changes.length > 0) expect.fail(`${describeChanges(changes)}\nIf this is on purpose: npm run golden:update`);
});
