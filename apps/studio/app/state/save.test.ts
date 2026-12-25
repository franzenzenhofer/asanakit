import { describe, expect, it } from 'vitest';
import { parseAuthoredPose } from '@franzenzenhofer/asanakit-engine';
import { memoryKV, type KV } from './kv.js';
import { openPage } from '../../tests/open-page.js';
import { libraryPose, storedSheet } from '../../tests/stored.js';

const POSES_KEY = 'asanakit.my-poses';
const SHEETS_KEY = 'asanakit.my-sheets';
const SAVED_AT = '2026-12-01T00:00:00.000Z';

const names = (list: readonly { name: string }[]): string[] => list.map((entry) => entry.name).sort();
const ids = (list: readonly { id: string }[]): string[] => list.map((entry) => entry.id).sort();

const storedPose = (id: string, name: string) =>
  ({ id, name, yaml: `asanakit: 3\nkind: pose\nid: ${id}\nname: ${name}\n`, savedAt: SAVED_AT });

describe('saving sheets', () => {
  it('keeps two new sheets as two entries', async () => {
    const page = await openPage(memoryKV());
    page.patchSheet({ name: 'Monday' });
    page.saveSheet();
    page.loadSheet(page.blankSheet());
    page.patchSheet({ name: 'Tuesday' });
    page.saveSheet();
    expect(names(page.collection.mySheets.value)).toEqual(['Monday', 'Tuesday']);
    expect(new Set(ids(page.collection.mySheets.value)).size).toBe(2);
    for (const { id, spec } of page.collection.mySheets.value) expect(spec.id).toBe(id);
  });

  it('keeps one entry when a sheet is renamed and saved again', async () => {
    const page = await openPage(memoryKV());
    page.saveSheet();
    page.patchSheet({ name: 'Renamed' });
    page.saveSheet();
    expect(names(page.collection.mySheets.value)).toEqual(['Renamed']);
  });

  it('updates the saved sheet that was opened, and only that one', async () => {
    const page = await openPage(memoryKV());
    page.saveSheet();
    page.loadSheet(page.blankSheet());
    page.patchSheet({ name: 'Second' });
    page.saveSheet();
    const first = page.collection.mySheets.value.find((s) => s.name !== 'Second');
    if (first === undefined) throw new Error('the first sheet is gone');
    page.openSavedSheet(first);
    page.patchSheet({ name: 'First, changed' });
    page.saveSheet();
    expect(names(page.collection.mySheets.value)).toEqual(['First, changed', 'Second']);
  });

  it('does not let an imported or shared sheet replace a saved one with the same id', async () => {
    const page = await openPage(memoryKV());
    page.saveSheet();
    page.loadSheet({ ...page.blankSheet(), name: 'From a colleague' });
    page.saveSheet();
    page.patchSheet({ name: 'From a colleague, changed' });
    page.saveSheet();
    expect(names(page.collection.mySheets.value)).toEqual(['From a colleague, changed', 'My Practice Sheet']);
  });

  it('keeps both sheets started from the same sheet of the library', async () => {
    const page = await openPage(memoryKV());
    const { library } = await import('./library.js');
    const practice = library().sheets[0];
    if (practice === undefined) throw new Error('no bundled sheet');
    page.startFromSheet(practice);
    page.patchSheet({ name: 'Short version' });
    page.saveSheet();
    page.startFromSheet(practice);
    page.saveSheet();
    expect(names(page.collection.mySheets.value)).toEqual([practice.name, 'Short version'].sort());
  });

  it('keeps the description of a sheet of the library, which is printed in full', async () => {
    const page = await openPage(memoryKV());
    const { library } = await import('./library.js');
    const practice = library().sheets.find(({ description = '' }) => description.length > 100);
    if (practice === undefined) throw new Error('no bundled sheet with a long description');
    page.startFromSheet(practice);
    expect(page.sheet.value.description).toBe(practice.description);
  });

  it('saves a deleted sheet again when it is still open', async () => {
    const page = await openPage(memoryKV());
    page.saveSheet();
    page.collection.removeSheet('my-sheet');
    page.saveSheet();
    expect(ids(page.collection.mySheets.value)).toEqual(['my-sheet']);
  });
});

describe('saving poses', () => {
  it('keeps two new poses as two entries, and a renamed one as one', async () => {
    const page = await openPage(memoryKV());
    page.savePose();
    page.dispatch({ type: 'set-meta', patch: { name: 'First' } });
    page.savePose();
    page.loadPose(page.blankPose());
    page.dispatch({ type: 'set-meta', patch: { name: 'Second' } });
    page.savePose();
    expect(names(page.collection.myPoses.value)).toEqual(['First', 'Second']);
    for (const { id, yaml } of page.collection.myPoses.value) expect(parseAuthoredPose(yaml)).toMatchObject({ id });
  });

  it('keeps two copies of the same library pose', async () => {
    const page = await openPage(memoryKV());
    const { library } = await import('./library.js');
    const yaml = library().byId.get('tadasana')?.yaml ?? '';
    page.forkPose(yaml);
    page.dispatch({ type: 'set-root', field: 'yaw', value: 30 });
    page.savePose();
    page.forkPose(yaml);
    page.savePose();
    expect(ids(page.collection.myPoses.value)).toEqual(['tadasana-variation', 'tadasana-variation-2']);
  });

  it('updates the saved pose that was opened, and only that one', async () => {
    const kv = memoryKV();
    kv.set(POSES_KEY, JSON.stringify([storedPose('one', 'One'), storedPose('two', 'Two')]));
    const page = await openPage(kv);
    page.openSavedPose(storedPose('one', 'One'));
    page.dispatch({ type: 'set-meta', patch: { name: 'One, changed' } });
    page.savePose();
    expect(ids(page.collection.myPoses.value)).toEqual(['one', 'two']);
    expect(names(page.collection.myPoses.value)).toEqual(['One, changed', 'Two']);
  });

  it('gives an imported pose an id that neither a saved nor a library pose has', async () => {
    const kv = memoryKV();
    kv.set(POSES_KEY, JSON.stringify([storedPose('one', 'One')]));
    const page = await openPage(kv);
    for (const id of ['one', 'tadasana']) {
      page.loadPose(parseAuthoredPose(storedPose(id, 'Imported').yaml));
      page.savePose();
    }
    expect(ids(page.collection.myPoses.value)).toEqual(['one', 'one-2', 'tadasana-2']);
  });

  it('still updates its own entry after undoing past the first save', async () => {
    const kv = memoryKV();
    kv.set(POSES_KEY, JSON.stringify([storedPose('my-asana', 'Older pose')]));
    const page = await openPage(kv);
    page.dispatch({ type: 'set-root', field: 'yaw', value: 30 });
    page.savePose();
    page.undoEdit();
    page.savePose();
    expect(ids(page.collection.myPoses.value)).toEqual(['my-asana', 'my-asana-2']);
    expect(names(page.collection.myPoses.value)).toEqual(['My Asana', 'Older pose']);
  });
});

describe('saving after a reload', () => {
  it('still updates the saved document the draft belongs to', async () => {
    const kv = memoryKV();
    const before = await openPage(kv);
    before.saveSheet();
    before.savePose();
    before.flush();

    const after = await openPage(kv);
    after.patchSheet({ name: 'Changed later' });
    after.dispatch({ type: 'set-meta', patch: { name: 'Changed later' } });
    after.saveSheet();
    after.savePose();
    expect(names(after.collection.mySheets.value)).toEqual(['Changed later']);
    expect(names(after.collection.myPoses.value)).toEqual(['Changed later']);
  });

  it('does not tie a new document to the one that was open before it', async () => {
    const kv = memoryKV();
    const before = await openPage(kv);
    before.saveSheet();
    before.flush();
    before.loadSheet({ ...before.blankSheet(), name: 'New one' });
    before.flush();

    const after = await openPage(kv);
    after.saveSheet();
    expect(names(after.collection.mySheets.value)).toEqual(['My Practice Sheet', 'New one']);
  });
});

describe('a draft write that fails halfway', () => {
  it('leaves a document of its own, not one tied to the wrong entry', async () => {
    const store = memoryKV();
    const page = await openPage(store);
    page.saveSheet();
    page.flush();
    page.loadSheet({ ...page.blankSheet(), name: 'Second' });
    page.saveSheet();
    page.flush();
    const [first] = page.collection.mySheets.value.filter((s) => s.id === 'my-sheet');
    if (first === undefined) throw new Error('the first sheet is gone');

    const full: KV = {
      ...store,
      set: (key, value) => {
        if (key.endsWith('.saved-as')) throw new Error('storage is full');
        store.set(key, value);
      },
    };
    const limited = await openPage(full);
    limited.openSavedSheet(first);
    expect(() => limited.flush()).toThrow('storage is full');

    const after = await openPage(store);
    expect(after.sheet.value.name).toBe('My Practice Sheet');
    expect(after.sheetSavedAs.value).toBeNull();
  });
});

describe('saving from two tabs', () => {
  it('keeps the document each tab saved', async () => {
    const kv = memoryKV();
    const left = await openPage(kv);
    const right = await openPage(kv);
    left.patchSheet({ name: 'Left' });
    right.patchSheet({ name: 'Right' });
    left.saveSheet();
    right.saveSheet();
    left.savePose();
    right.savePose();
    const reloaded = await openPage(kv);
    expect(names(reloaded.collection.mySheets.value)).toEqual(['Left', 'Right']);
    expect(reloaded.collection.myPoses.value).toHaveLength(2);
  });
});

describe('documents saved by the released app', () => {
  it('opens and updates the one sheet it could keep, beside a new one', async () => {
    const kv = memoryKV();
    kv.set(SHEETS_KEY, JSON.stringify([storedSheet('my-sheet', 'Old sheet')]));
    const page = await openPage(kv);
    page.patchSheet({ name: 'New sheet' });
    page.saveSheet();
    page.openSavedSheet(storedSheet('my-sheet', 'Old sheet'));
    page.addPose(0, libraryPose('balasana'));
    page.saveSheet();
    expect(names(page.collection.mySheets.value)).toEqual(['New sheet', 'Old sheet']);
    const old = page.collection.mySheets.value.find((s) => s.name === 'Old sheet');
    expect(old?.id).toBe('my-sheet');
    expect(old?.spec.sections?.[0]?.steps).toHaveLength(2);
  });

  it('updates a pose that was saved under the id of a library pose', async () => {
    const kv = memoryKV();
    kv.set(POSES_KEY, JSON.stringify([storedPose('tadasana', 'My mountain')]));
    const page = await openPage(kv);
    page.openSavedPose(storedPose('tadasana', 'My mountain'));
    page.dispatch({ type: 'set-meta', patch: { name: 'My taller mountain' } });
    page.savePose();
    expect(ids(page.collection.myPoses.value)).toEqual(['tadasana']);
    expect(names(page.collection.myPoses.value)).toEqual(['My taller mountain']);
  });

  it('saves a pose draft of unknown origin as a copy, never over a saved pose', async () => {
    const kv = memoryKV();
    kv.set(POSES_KEY, JSON.stringify([storedPose('my-asana', 'Saved')]));
    kv.set('asanakit.draft', storedPose('my-asana', 'Draft').yaml);
    const page = await openPage(kv);
    page.savePose();
    expect(names(page.collection.myPoses.value)).toEqual(['Draft', 'Saved']);
  });
});
