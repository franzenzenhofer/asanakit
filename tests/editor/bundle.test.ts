import { describe, expect, it } from 'vitest';
import {
  bundleSheet, parsePose, parseSheet, placePose, serializePose, serializeSheet, type PoseSpec, type PoseSpecInput, type SheetSpecInput,
} from '@franzenzenhofer/asanakit-engine';
import type { SavedPose } from '../../editor/app/state/collection.js';
import { memoryKV } from '../../editor/app/state/kv.js';
import { library } from '../../editor/app/state/library.js';
import { poseSources } from '../../editor/app/state/pose-sources.js';
import { buildPreview } from '../../editor/app/state/sheet-doc.js';
import { openPage } from './open-page.js';

const POSES_KEY = 'asanakit.my-poses';

const poseOf = (id: string, name: string, knee = 0): PoseSpecInput =>
  ({ asanakit: 2, id, name, figure: { joints: { shinL: knee } } });
const own = (id: string, name: string, knee = 0): SavedPose =>
  ({ id, name, yaml: serializePose(poseOf(id, name, knee)), savedAt: '2026-12-01T00:00:00.000Z' });
const sheetOf = (steps: readonly string[], poses?: PoseSpecInput[]): SheetSpecInput => ({
  asanakit: 2,
  id: 'shared',
  name: 'Shared',
  sections: [{ name: 'Practice', steps: steps.map((pose) => ({ pose })) }],
  ...(poses === undefined ? {} : { poses }),
});
const libraryPose = (id: string): PoseSpec => {
  const entry = library().byId.get(id);
  if (entry === undefined) throw new Error(`no library pose ${id}`);
  return entry.pose;
};
const names = (sheet: SheetSpecInput): string[] => (sheet.poses ?? []).map((p) => p.name);
const drawn = (sheet: SheetSpecInput, mine: readonly SavedPose[]): string[] => {
  const preview = buildPreview(sheet, mine);
  expect(preview.errors).toEqual([]);
  return (preview.layout?.pages ?? []).flatMap((p) => p.cells.flatMap((c) => (c.kind === 'pose' ? [c.step.pose.name] : [])));
};

describe('bundling a sheet', () => {
  it('round-trips a foreign inline pose and an own pose together', () => {
    const mine = [own('my-asana', 'Mine', 30), own('unused', 'Unused')];
    const sheet = sheetOf(['theirs', 'my-asana', 'tadasana'], [poseOf('theirs', 'Theirs', 60)]);
    const again = parseSheet(serializeSheet(bundleSheet(sheet, poseSources(mine))));
    expect(names(again)).toEqual(['Theirs', 'Mine']);
    expect(again.poses.map((p) => p.figure.joints.shinL)).toEqual([60, 30]);
    // The receiver has none of the sender's own poses.
    expect(drawn(again, [])).toEqual(['Theirs', 'Mine', libraryPose('tadasana').name]);
  });

  it('keeps two inline poses with one id, draws the same one everywhere and says so', () => {
    const sheet = sheetOf(['x'], [poseOf('x', 'First', 10), poseOf('x', 'Second', 20)]);
    expect(names(bundleSheet(sheet, poseSources([])))).toEqual(['First', 'Second']);
    expect(drawn(sheet, [])).toEqual(['Second']);
    expect(buildPreview(sheet, []).notes.join()).toContain('Second');
  });
});

describe('the order of pose sources', () => {
  it('draws an own pose with a library id in the preview and in the shared sheet', () => {
    const mine = [own('tadasana', 'My mountain')];
    const sheet = sheetOf(['tadasana']);
    expect(drawn(sheet, mine)).toEqual(['My mountain']);
    expect(drawn(bundleSheet(sheet, poseSources(mine)), [])).toEqual(['My mountain']);
  });

  it('says when an own pose differs from the copy in the sheet, and only then', () => {
    const sheet = sheetOf(['x'], [poseOf('x', 'Theirs', 10)]);
    expect(buildPreview(sheet, [own('x', 'Mine', 20)]).notes).toHaveLength(1);
    expect(buildPreview(sheet, [own('x', 'Theirs', 10)]).notes).toEqual([]);
    const mine = own('x', 'Mine', 20);
    expect(buildPreview(placePose(sheet, parsePose(mine.yaml), poseSources([mine])).sheet, [mine]).notes).toEqual([]);
  });

  it('draws the copy in the sheet even when the own pose of that id is unreadable', () => {
    const broken: SavedPose = { ...own('x', 'Broken'), yaml: 'asanakit: 1' };
    expect(drawn(sheetOf(['x'], [poseOf('x', 'Theirs')]), [broken])).toEqual(['Theirs']);
    expect(buildPreview(sheetOf(['x']), [broken]).errors).toHaveLength(1);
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
    page.importSheet(sheetOf(['theirs', 'my-asana'], [poseOf('theirs', 'Theirs')]), page.collection.myPoses.value);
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
    page.importSheet(sheetOf(['tadasana', 'balasana']), page.collection.myPoses.value);
    expect(names(page.sheet.value)).toEqual([libraryPose('tadasana').name]);
    expect(drawn(page.sheet.value, page.collection.myPoses.value)[0]).toBe(libraryPose('tadasana').name);
  });

  it('adds the picked pose as a step', async () => {
    const mine = own('x', 'Mine', 20);
    const page = await openPage(withOwn(mine));
    page.loadSheet(sheetOf(['x'], [poseOf('x', 'Theirs', 10)]));
    page.addPose(0, parsePose(mine.yaml), [mine]);
    expect(drawn(page.sheet.value, [mine])).toEqual(['Theirs', 'Mine']);
  });

  it('adds a pose at the end, also to a sheet without sections', async () => {
    const page = await openPage(memoryKV());
    page.loadSheet({ asanakit: 2, id: 'bare', name: 'Bare' });
    page.appendPose(libraryPose('tadasana'), []);
    page.addSection('Rest');
    page.appendPose(libraryPose('balasana'), []);
    expect(page.sheet.value.sections).toEqual([
      { name: 'Practice', steps: [{ pose: 'tadasana' }] },
      { name: 'Rest', steps: [{ pose: 'balasana' }] },
    ]);
  });

  it('never gives a new pose the id a sheet uses for a deleted one', async () => {
    const page = await openPage(withOwn(own('my-asana', 'Deleted')));
    page.addStep(0, 'my-asana');
    page.collection.removePose('my-asana');
    page.loadPose(page.blankPose());
    page.savePose();
    expect(page.collection.myPoses.value.map((p) => p.id)).toEqual(['my-asana-2']);
  });
});
