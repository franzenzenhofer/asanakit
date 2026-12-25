import { describe, expect, it } from 'vitest';
import {
  contentHash, parsePose, parseSheet, placePose, serializePose, serializeSheet, type PoseSpecInput, type SheetSpecInput,
} from '@franzenzenhofer/asanakit-engine';
import type { SavedPose } from './collection.js';
import { memoryKV } from './kv.js';
import { buildPreview } from './sheet-doc.js';
import { openPage } from '../../tests/open-page.js';
import { libraryPose } from '../../tests/stored.js';

const POSES_KEY = 'asanakit.my-poses';

const poseOf = (id: string, name: string, knee = 0): PoseSpecInput =>
  ({ asanakit: 3, kind: 'pose', id, name, figure: { joints: { shinL: knee } } });
const own = (id: string, name: string, knee = 0): SavedPose =>
  ({ id, name, yaml: serializePose(poseOf(id, name, knee)), savedAt: '2026-12-01T00:00:00.000Z' });
const sheetOf = (steps: readonly string[], poses: SheetSpecInput['poses']): SheetSpecInput => ({
  asanakit: 3,
  kind: 'sheet',
  id: 'shared',
  name: 'Shared',
  sections: [{ name: 'Practice', steps: steps.map((pose) => ({ pose })) }],
  poses,
});
const names = (sheet: SheetSpecInput): string[] => parseSheet(serializeSheet(sheet)).poses.map((p) => ('name' in p ? p.name : p.id));
const drawn = (sheet: SheetSpecInput, mine: readonly SavedPose[]): string[] => {
  const preview = buildPreview(sheet, mine);
  expect(preview.errors).toEqual([]);
  return (preview.layout?.pages ?? []).flatMap((p) => p.cells.flatMap((c) => (c.kind === 'pose' ? [c.step.pose.name] : [])));
};

describe('an own pose that differs from the copy in the sheet', () => {
  it('changes nothing in the sheet, and the teacher is told', () => {
    const sheet = sheetOf(['tadasana'], [libraryPose('tadasana')]);
    const mine = own('tadasana', 'My mountain');
    expect(drawn(sheet, [mine])).toEqual([libraryPose('tadasana').name]);
    expect(buildPreview(sheet, [mine]).notes.join()).toContain('"My mountain" in My poses is different');
  });

  it('is only worth a note while the sheet does not have it too', () => {
    const sheet = sheetOf(['x'], [poseOf('x', 'Theirs', 10)]);
    expect(buildPreview(sheet, [own('x', 'Mine', 20)]).notes).toHaveLength(1);
    expect(buildPreview(sheet, [own('x', 'Theirs', 10)]).notes).toEqual([]);
    const mine = own('x', 'Mine', 20);
    expect(buildPreview(placePose(sheet, parsePose(mine.yaml)).sheet, [mine]).notes).toEqual([]);
  });

  it('does not matter when it is unreadable', () => {
    const broken: SavedPose = { ...own('x', 'Broken'), yaml: 'asanakit: 1' };
    expect(drawn(sheetOf(['x'], [poseOf('x', 'Theirs')]), [broken])).toEqual(['Theirs']);
  });
});

describe('a sheet from outside', () => {
  it('gets the library poses it pins, and keeps those it brings along', async () => {
    const page = await openPage(memoryKV());
    const hash = await contentHash(libraryPose('tadasana'));
    await page.importSheet(sheetOf(['theirs', 'tadasana'], [poseOf('theirs', 'Theirs', 60), { id: 'tadasana', hash }]));
    expect(drawn(page.sheet.value, [])).toEqual(['Theirs', libraryPose('tadasana').name]);
  });

  it('is refused when it pins another version of a library pose, and the open sheet stays', async () => {
    const page = await openPage(memoryKV());
    const hash = await contentHash(libraryPose('balasana'));
    await expect(page.importSheet(sheetOf(['tadasana'], [{ id: 'tadasana', hash }]))).rejects.toThrow('tadasana');
    expect(page.sheet.value).toEqual(page.blankSheet());
  });
});

describe('the working sheet', () => {
  const withOwn = (...poses: SavedPose[]) => {
    const kv = memoryKV();
    kv.set(POSES_KEY, JSON.stringify(poses));
    return kv;
  };

  it('saves with every pose, and survives a reload and the deletion of the own pose', async () => {
    const kv = withOwn(own('my-asana', 'Mine'));
    const page = await openPage(kv);
    await page.importSheet(sheetOf(['theirs'], [poseOf('theirs', 'Theirs')]));
    page.collection.myPoses.value.forEach(({ yaml }) => page.addPose(0, parsePose(yaml)));
    page.saveSheet();
    page.flush();
    page.collection.removePose('my-asana');

    const after = await openPage(kv);
    const saved = after.collection.mySheets.value[0];
    if (saved === undefined) throw new Error('nothing was saved');
    expect(drawn(saved.spec, [])).toEqual(['Theirs', 'Mine']);
    expect(drawn(after.sheet.value, [])).toEqual(['Theirs', 'Mine']);
  });

  it('keeps the library poses of a sheet from outside when an own pose has the same id', async () => {
    const page = await openPage(withOwn(own('tadasana', 'My mountain')));
    await page.importSheet(sheetOf(['tadasana'], [{ id: 'tadasana', hash: await contentHash(libraryPose('tadasana')) }]));
    expect(names(page.sheet.value)).toEqual([libraryPose('tadasana').name]);
  });

  it('adds the picked pose as a step', async () => {
    const mine = own('x', 'Mine', 20);
    const page = await openPage(withOwn(mine));
    page.loadSheet(sheetOf(['x'], [poseOf('x', 'Theirs', 10)]));
    page.addPose(0, parsePose(mine.yaml));
    expect(drawn(page.sheet.value, [mine])).toEqual(['Theirs', 'Mine']);
  });

  it('adds a pose at the end, also to a sheet without sections', async () => {
    const page = await openPage(memoryKV());
    page.loadSheet({ asanakit: 3, kind: 'sheet', id: 'bare', name: 'Bare' });
    page.appendPose(libraryPose('tadasana'));
    page.addSection('Rest');
    page.appendPose(libraryPose('balasana'));
    expect(page.sheet.value.sections).toEqual([
      { name: 'Practice', steps: [{ pose: 'tadasana' }] },
      { name: 'Rest', steps: [{ pose: 'balasana' }] },
    ]);
  });

  it('never gives a new pose the id a sheet uses for a deleted one', async () => {
    const page = await openPage(withOwn(own('my-asana', 'Deleted')));
    page.collection.myPoses.value.forEach(({ yaml }) => page.addPose(0, parsePose(yaml)));
    page.collection.removePose('my-asana');
    page.loadPose(page.blankPose());
    page.savePose();
    expect(page.collection.myPoses.value.map((p) => p.id)).toEqual(['my-asana-2']);
  });
});
