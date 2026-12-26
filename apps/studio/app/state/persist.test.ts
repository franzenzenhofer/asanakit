import { describe, expect, it, vi } from 'vitest';
import { completeSheet, parseAuthoredPose, serializePose } from '@franzenzenhofer/asanakit-engine';
import { memoryKV, type KV } from './kv.js';
import { openPage } from '../../tests/open-page.js';
import { libraryPose, storedPose } from '../../tests/stored.js';

const POSE_KEY = 'asanakit.draft';
const SHEET_KEY = 'asanakit.sheet-draft';

const autosaved = (kv: KV, key: string, text: string): Promise<void> =>
  vi.waitFor(() => expect(kv.get(key) ?? '').toContain(text), { timeout: 3000 });

describe('sheet draft', () => {
  it('survives a reload after edits', async () => {
    const kv = memoryKV();
    const before = await openPage(kv);
    before.patchSheet({ name: 'Monday: "Hips" & hamstrings', footer: 'Studio' });
    before.patchPrint({ columns: 3 });
    before.patchPrint({ orientation: 'landscape' });
    before.addPose(0, libraryPose('tadasana'));
    before.patchStep({ section: 0, step: 0 }, { side: 'both', breath: 'inhale', count: 5 });
    before.addSection('Cool down');
    before.addPose(1, libraryPose('balasana'));
    await autosaved(kv, SHEET_KEY, 'balasana');

    const after = await openPage(kv);
    expect(after.sheet.value).not.toBe(before.sheet.value);
    // A library pose spells out defaults, which a draft does not store: both must mean the same.
    expect(completeSheet(after.sheet.value)).toEqual(completeSheet(before.sheet.value));
  });

  it('keeps the poses a sheet carries inline', async () => {
    const kv = memoryKV();
    const before = await openPage(kv);
    before.loadSheet({ ...before.blankSheet(), poses: [{ ...before.blankPose(), id: 'colleagues-pose' }] });
    await autosaved(kv, SHEET_KEY, 'colleagues-pose');

    const after = await openPage(kv);
    // The blank pose spells out defaults, which a draft does not store: both must mean the same.
    expect(completeSheet(after.sheet.value)).toEqual(completeSheet(before.sheet.value));
  });

  it('reloads a sheet that repeats one step object many times', async () => {
    const kv = memoryKV();
    const before = await openPage(kv);
    const step = { pose: 'tadasana' };
    before.loadSheet({ ...before.blankSheet(), sections: [{ name: 'Repeat', steps: Array.from({ length: 150 }, () => step) }], poses: [libraryPose('tadasana')] });
    await autosaved(kv, SHEET_KEY, 'Repeat');

    const after = await openPage(kv);
    expect(after.stepCount.value).toBe(150);
  });

  it('boots with a blank sheet when the draft is unreadable, and keeps the pose draft', async () => {
    const kv = memoryKV();
    const first = await openPage(kv);
    kv.set(POSE_KEY, serializePose({ ...first.blankPose(), name: 'Kept Pose' }));
    kv.set(SHEET_KEY, 'asanakit: 99');

    const after = await openPage(kv);
    expect(after.sheet.value).toEqual(after.blankSheet());
    expect(after.pose.value.name).toBe('Kept Pose');
  });
});

describe('flush', () => {
  it('writes pending edits of both drafts at once', async () => {
    const kv = memoryKV();
    const before = await openPage(kv);
    before.dispatch({ type: 'set-joint', bone: 'thighL', channel: 'flex', value: 70 });
    before.addSection('Cool down');
    before.flush();

    const after = await openPage(kv);
    expect(after.pose.value.figure?.joints?.thighL).toBe(70);
    expect(after.pose.value).toEqual(parseAuthoredPose(serializePose(before.pose.value)));
    expect(after.sheet.value).toEqual(before.sheet.value);
  });

  it('writes nothing when nothing was edited, so a hidden tab keeps the newer draft of another tab', async () => {
    const kv = memoryKV();
    const idle = await openPage(kv);
    const active = await openPage(kv);
    active.patchSheet({ name: 'Newer sheet' });
    active.dispatch({ type: 'set-root', field: 'yaw', value: 30 });
    active.flush();
    const stored = [kv.get(POSE_KEY), kv.get(SHEET_KEY)];

    idle.flush();
    await new Promise((resolve) => setTimeout(resolve, 600));
    expect([kv.get(POSE_KEY), kv.get(SHEET_KEY)]).toEqual(stored);
  });

  it('performs no write without edits, nor a second one after a flush', async () => {
    const store = memoryKV();
    const writes: string[] = [];
    const kv: KV = { ...store, set: (key, value) => { writes.push(key); store.set(key, value); } };
    const page = await openPage(kv);
    page.flush();
    expect(writes).toEqual([]);

    page.patchSheet({ name: 'Once' });
    page.flush();
    page.flush();
    await new Promise((resolve) => setTimeout(resolve, 600));
    expect(writes).toEqual([SHEET_KEY]);
  });
});

describe('stored data', () => {
  it('loads a pose draft when no sheet was stored', async () => {
    const kv = memoryKV();
    const stored = 'asanakit: 3\nkind: pose\nid: my-warrior\nname: My Warrior\nfigure:\n  joints:\n    thighL: 90\n';
    kv.set(POSE_KEY, stored);

    const page = await openPage(kv);
    expect(page.pose.value).toEqual({
      asanakit: 3, kind: 'pose', id: 'my-warrior', name: 'My Warrior', figure: { joints: { thighL: 90 } },
    });
    expect(page.sheet.value).toEqual(page.blankSheet());
  });

  it('sets a sheet with a key the format does not know aside as a whole, and keeps one with an x- key', async () => {
    const kv = memoryKV();
    const entry = (id: string, more: object): object =>
      ({ id, name: 'S', spec: { asanakit: 3, kind: 'sheet', id, name: 'S', ...more }, savedAt: '2026-12-01T00:00:00.000Z' });
    const [unknown, extended] = [entry('unknown', { colour: 'red' }), entry('extended', { 'x-colour': 'red' })];
    kv.set('asanakit.my-sheets', JSON.stringify([unknown, extended]));

    const page = await openPage(kv);
    page.collection.refresh();
    expect(page.setAsideTexts('asanakit.my-sheets')).toEqual([JSON.stringify(unknown)]);
    page.collection.mySheets.value.forEach(page.openSavedSheet);
    page.addSection('Cool down');
    page.flush();
    expect(kv.get(SHEET_KEY)).toBe(
      'asanakit: 3\nkind: sheet\nid: extended\nname: S\nsections:\n  - name: Cool down\n    steps: []\nx-colour: red\n',
    );
  });

  it('leaves the saved poses and saved sheets untouched', async () => {
    const kv = memoryKV();
    const poses = [storedPose('p', 'P')];
    const sheets = [{ id: 's', name: 'S', spec: { asanakit: 3, kind: 'sheet', id: 's', name: 'S' }, savedAt: '2026-12-01T00:00:00.000Z' }];
    kv.set('asanakit.my-poses', JSON.stringify(poses));
    kv.set('asanakit.my-sheets', JSON.stringify(sheets));

    const page = await openPage(kv);
    page.patchSheet({ name: 'Working sheet' });
    await autosaved(kv, SHEET_KEY, 'Working sheet');

    const { createCollection } = await import('./collection.js');
    const collection = createCollection(kv);
    expect(collection.myPoses.value).toEqual(poses);
    expect(collection.mySheets.value).toEqual(sheets);
  });
});
