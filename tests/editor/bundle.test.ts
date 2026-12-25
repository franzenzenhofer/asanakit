import { describe, expect, it } from 'vitest';
import { parseSheet, type PoseSpec, type PoseSpecInput, type SheetSpecInput } from '../../src/model/index.js';
import { bundleSheet, placePose, poseResolver } from '../../editor/app/state/bundle.js';
import type { SavedPose } from '../../editor/app/state/collection.js';
import { memoryKV } from '../../editor/app/state/kv.js';
import { library } from '../../editor/app/state/library.js';
import { fromYaml, toSheetYaml, toYaml } from '../../editor/app/state/serialize.js';
import { buildPreview } from '../../editor/app/state/sheet-doc.js';
import { openPage } from './open-page.js';

const POSES_KEY = 'asanakit.my-poses';

const poseOf = (id: string, name: string, knee = 0): PoseSpecInput =>
  ({ asanakit: 2, id, name, discipline: 'yoga', figure: { joints: { shinL: knee } } });
const own = (id: string, name: string, knee = 0): SavedPose =>
  ({ id, name, yaml: toYaml(poseOf(id, name, knee)), savedAt: '2026-12-01T00:00:00.000Z' });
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
    const again = parseSheet(toSheetYaml(bundleSheet(sheet, mine)));
    expect(names(again)).toEqual(['Theirs', 'Mine']);
    expect(again.poses.map((p) => p.figure.joints.shinL)).toEqual([60, 30]);
    // The receiver has none of the sender's own poses.
    expect(drawn(again, [])).toEqual(['Theirs', 'Mine', libraryPose('tadasana').name]);
  });

  it('keeps inline poses no step uses, and leaves its input alone', () => {
    const sheet = sheetOf(['my-asana'], [poseOf('spare', 'Spare')]);
    const before = structuredClone(sheet);
    expect(names(bundleSheet(sheet, [own('my-asana', 'Mine')]))).toEqual(['Spare', 'Mine']);
    expect(sheet).toEqual(before);
  });

  it('changes nothing the second time', () => {
    const mine = [own('my-asana', 'Mine')];
    const once = bundleSheet(sheetOf(['my-asana']), mine);
    expect(bundleSheet(once, mine)).toBe(once);
  });

  it('keeps two inline poses with one id, draws the same one everywhere and says so', () => {
    const sheet = sheetOf(['x'], [poseOf('x', 'First', 10), poseOf('x', 'Second', 20)]);
    expect(names(bundleSheet(sheet, []))).toEqual(['First', 'Second']);
    expect(poseResolver(sheet.poses, [])('x')?.pose.name).toBe('Second');
    expect(drawn(sheet, [])).toEqual(['Second']);
    expect(buildPreview(sheet, []).notes.join()).toContain('Second');
  });
});

describe('the order of pose sources', () => {
  it('is inline, own, library', () => {
    const mine = [own('tadasana', 'My mountain')];
    const inline = [poseOf('tadasana', 'Their mountain')];
    expect(poseResolver(inline, mine)('tadasana')).toMatchObject({ from: 'inline', pose: { name: 'Their mountain' } });
    expect(poseResolver([], mine)('tadasana')).toMatchObject({ from: 'own', pose: { name: 'My mountain' } });
    expect(poseResolver([], [])('tadasana')).toMatchObject({ from: 'library' });
    expect(poseResolver([], [])('nowhere')).toBeUndefined();
  });

  it('draws an own pose with a library id in the preview and in the shared sheet', () => {
    const mine = [own('tadasana', 'My mountain')];
    const sheet = sheetOf(['tadasana']);
    expect(drawn(sheet, mine)).toEqual(['My mountain']);
    expect(drawn(bundleSheet(sheet, mine), [])).toEqual(['My mountain']);
  });

  it('says when an own pose differs from the copy in the sheet, and only then', () => {
    const sheet = sheetOf(['x'], [poseOf('x', 'Theirs', 10)]);
    expect(buildPreview(sheet, [own('x', 'Mine', 20)]).notes).toHaveLength(1);
    expect(buildPreview(sheet, [own('x', 'Theirs', 10)]).notes).toEqual([]);
    const mine = own('x', 'Mine', 20);
    expect(buildPreview(placePose(sheet, fromYaml(mine.yaml), [mine]).sheet, [mine]).notes).toEqual([]);
  });

  it('draws the copy in the sheet even when the own pose of that id is unreadable', () => {
    const broken: SavedPose = { ...own('x', 'Broken'), yaml: 'asanakit: 1' };
    expect(drawn(sheetOf(['x'], [poseOf('x', 'Theirs')]), [broken])).toEqual(['Theirs']);
    expect(buildPreview(sheetOf(['x']), [broken]).errors).toHaveLength(1);
  });
});

describe('placing a picked pose', () => {
  it('names the pose when the id already means it', () => {
    const sheet = sheetOf([]);
    expect(placePose(sheet, libraryPose('tadasana'), [])).toEqual({ sheet, id: 'tadasana' });
    const mine = own('my-asana', 'Mine');
    expect(placePose(sheet, fromYaml(mine.yaml), [mine])).toEqual({ sheet, id: 'my-asana' });
  });

  it('brings an own pose in beside a different inline pose with the same id, once', () => {
    const mine = own('x', 'Mine', 20);
    const sheet = sheetOf(['x'], [poseOf('x', 'Theirs', 10)]);
    const placed = placePose(sheet, fromYaml(mine.yaml), [mine]);
    expect(placed.id).toBe('x-2');
    expect(names(placed.sheet)).toEqual(['Theirs', 'Mine']);
    expect(placePose(placed.sheet, fromYaml(mine.yaml), [mine])).toEqual(placed);
  });

  it('gives the library pose when that was picked, although an own pose has its id', () => {
    const mine = [own('tadasana', 'My mountain')];
    const mountain = libraryPose('tadasana');
    const placed = placePose(sheetOf(['tadasana']), mountain, mine);
    expect(placed.id).toBe('tadasana-2');
    expect(poseResolver(placed.sheet.poses, mine)(placed.id)?.pose.name).toBe(mountain.name);
    expect(drawn(placed.sheet, mine)).toEqual(['My mountain']);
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
    page.addPose(0, fromYaml(mine.yaml), [mine]);
    expect(drawn(page.sheet.value, [mine])).toEqual(['Theirs', 'Mine']);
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
