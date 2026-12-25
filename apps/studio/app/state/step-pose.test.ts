import { describe, expect, it } from 'vitest';
import { carriedPoses, parsePose } from '@franzenzenhofer/asanakit-engine';
import { memoryKV, STORED } from './kv.js';
import { stepPose } from './step-pose.js';
import { openPage } from '../../tests/open-page.js';
import { libraryPose, storedSheet } from '../../tests/stored.js';

describe('a saved sheet with a pose the library does not have', () => {
  it('prints it, because it carries it', async () => {
    const kv = memoryKV();
    const takeoff = { ...libraryPose('tadasana'), id: 'takeoff', name: 'Takeoff' };
    kv.set(STORED.sheets, JSON.stringify([storedSheet('mixed', 'Mixed', ['tadasana', takeoff])]));
    const page = await openPage(kv);
    page.collection.mySheets.value.forEach(page.openSavedSheet);
    const { errors, pages } = page.buildPreview(page.sheet.value, []);
    expect(errors).toEqual([]);
    expect(pages.join()).toContain('Takeoff');
  });
});

describe('a step that asks for a side', () => {
  /** A page with an own pose with one knee bent, in a sheet that has it on both sides. */
  const pageWithLunge = async () => {
    const page = await openPage(memoryKV());
    page.dispatch({ type: 'set-joint', bone: 'shinL', channel: 'flex', value: 40 });
    addLunge(page);
    return page;
  };
  const addLunge = (page: Awaited<ReturnType<typeof openPage>>): void => {
    page.savePose();
    page.collection.myPoses.value.forEach(({ yaml }) => page.addPose(0, parsePose(yaml)));
    const last = (page.sheet.value.sections?.[0]?.steps.length ?? 0) - 1;
    page.patchStep({ section: 0, step: last }, { side: 'both' });
  };
  const previewOf = (page: Awaited<ReturnType<typeof pageWithLunge>>) => page.buildPreview(page.sheet.value, page.collection.myPoses.value);

  it('is told that the pose does not say which side it shows', async () => {
    const { errors, pages } = previewOf(await pageWithLunge());
    expect(pages).toEqual([]);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(/^Practice, step 1: The pose "my-asana" does not say which side it shows\./);
  });

  it('prints both sides once the pose says it and was added again', async () => {
    const page = await pageWithLunge();
    page.dispatch({ type: 'set-meta', patch: { shows: 'left' } });
    addLunge(page);
    page.removeStep({ section: 0, step: 0 });
    const { errors, layout } = previewOf(page);
    expect(errors).toEqual([]);
    const cells = layout?.pages.flatMap(({ cells }) => cells) ?? [];
    expect(cells.flatMap((cell) => (cell.kind === 'pose' ? [cell.step.side] : []))).toEqual(['right', 'left']);
  });
});

describe('the pose of a step', () => {
  it('is the pose, or the reason why there is none', () => {
    const find = carriedPoses({ poses: [libraryPose('tadasana'), { id: 'balasana' }] });
    expect(stepPose(find, 'tadasana')).toMatchObject({ pose: { id: 'tadasana' } });
    expect(stepPose(find, 'balasana')).toEqual({ problem: 'This sheet names the pose "balasana" and does not carry it.' });
  });
});
