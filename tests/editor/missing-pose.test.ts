import { describe, expect, it } from 'vitest';
import { poseResolver } from '../../editor/app/state/bundle.js';
import { memoryKV } from '../../editor/app/state/kv.js';
import { stepPose } from '../../editor/app/state/step-pose.js';
import { openPage } from './open-page.js';
import { storedPose, storedSheet } from './stored.js';

/** A pose the library shipped until the surf poses were removed. */
const REMOVED = 'takeoff';

const pageWithSavedSheet = async (steps: readonly string[]) => {
  const kv = memoryKV();
  kv.set('asanakit.my-sheets', JSON.stringify([storedSheet('mixed', 'Mixed', steps)]));
  const page = await openPage(kv);
  const saved = page.collection.mySheets.value[0];
  if (saved === undefined) throw new Error('the saved sheet was not loaded');
  page.openSavedSheet(saved);
  return page;
};

describe('a saved sheet that names a pose the library no longer has', () => {
  it('opens with all its steps and says which ones have no pose', async () => {
    const page = await pageWithSavedSheet(['tadasana', REMOVED, 'balasana', REMOVED]);
    expect(page.stepCount.value).toBe(4);
    const { errors, pages } = page.buildPreview(page.sheet.value, []);
    expect(pages).toEqual([]);
    expect(errors).toHaveLength(2);
    expect(errors[0]).toMatch(/^Practice, step 2: The pose "takeoff" is not in the library or in My poses\./);
    expect(errors[1]).toMatch(/^Practice, step 4: /);
  });

  it('prints again once the step is removed', async () => {
    const page = await pageWithSavedSheet(['tadasana', REMOVED]);
    page.removeStep(0, 1);
    const { errors, pages } = page.buildPreview(page.sheet.value, []);
    expect(errors).toEqual([]);
    expect(pages).toHaveLength(1);
  });

  it('keeps the step when the sheet is saved again', async () => {
    const page = await pageWithSavedSheet(['tadasana', REMOVED]);
    page.saveSheet();
    expect(page.collection.mySheets.value[0]?.spec.sections?.[0]?.steps.map((s) => s.pose)).toEqual(['tadasana', REMOVED]);
  });
});

describe('the pose of a step', () => {
  it('is the pose, or the reason why there is none', () => {
    const unreadable = { ...storedPose('mine', 'Mine'), yaml: 'asanakit: 1' };
    const resolve = poseResolver([], [unreadable]);
    expect(stepPose(resolve, 'tadasana')).toMatchObject({ pose: { id: 'tadasana' } });
    expect(stepPose(resolve, REMOVED)).toEqual({ problem: 'The pose "takeoff" is not in the library or in My poses.' });
    expect(stepPose(resolve, 'mine')).toEqual({ problem: 'Your pose "mine" cannot be read.' });
  });
});
