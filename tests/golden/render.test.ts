import { expect, test } from 'vitest';
import { goldenRenders, isStoredInFull } from '../../scripts/golden.js';
import { compareRenders, describeRenderChanges, writeActualFiles } from '../../scripts/golden-renders.js';

/** Far above the few seconds this takes, for a busy CI machine. */
const TIMEOUT_MS = 180_000;

/** Changed files are written to out/golden-actual/; the goldens only by `npm run golden:update`. */
test(
  'every golden picture, scene and sheet page is drawn as stored',
  async () => {
    const renders = await goldenRenders();
    const changes = await compareRenders(renders, isStoredInFull);
    if (changes.length === 0) return;
    const actual = await writeActualFiles(renders, changes);
    expect.fail(
      `${describeRenderChanges(changes)}\nWhat is drawn now: ${actual}\nIf this is on purpose: npm run golden:update`,
    );
  },
  TIMEOUT_MS,
);
