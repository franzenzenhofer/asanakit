import { describe, expect, it } from 'vitest';
import { parsePose, serializePose, type PoseSpec } from '@franzenzenhofer/asanakit-engine';
import type { SavedPose, SavedSheet } from '../state/collection.js';
import { memoryKV, STORED, type KV } from '../state/kv.js';
import { openPage } from '../../tests/open-page.js';
import { libraryPose, limitedKV, storedPose, storedSheet } from '../../tests/stored.js';

type Page = Awaited<ReturnType<typeof openPage>>;

const phone = (poses: readonly SavedPose[], sheets: readonly SavedSheet[] = [], kv: KV = memoryKV()): KV => {
  kv.set(STORED.poses, JSON.stringify(poses));
  kv.set(STORED.sheets, JSON.stringify(sheets));
  return kv;
};

/** The pose as a sheet carries it that was made with it. */
const poseIn = ({ yaml }: SavedPose): PoseSpec => parsePose(yaml);

const lists = (page: Page) => ({ poses: page.collection.myPoses.value, sheets: page.collection.mySheets.value });
const names = (list: readonly { name: string }[]): string[] => list.map((entry) => entry.name);

/** What the sheet prints, as pose name and left knee angle. */
const drawn = (page: Page, saved: Pick<SavedSheet, 'spec'> | undefined): string[] => {
  if (saved === undefined) throw new Error('no such sheet');
  const preview = page.buildPreview(saved.spec, page.collection.myPoses.value);
  expect(preview.errors).toEqual([]);
  return (preview.layout?.pages ?? []).flatMap((p) =>
    p.cells.flatMap((c) => (c.kind === 'pose' ? [`${c.step.pose.name} ${JSON.stringify(c.step.pose.figure.joints.shinL ?? 0)}`] : [])));
};

/** Two saved poses, one saved sheet, an unsaved pose and a saved sheet with unsaved changes. */
const everything = async (): Promise<Page> => {
  const monday = storedSheet('monday', 'Monday', [poseIn(storedPose('one', 'One')), 'tadasana']);
  const page = await openPage(phone([storedPose('one', 'One'), storedPose('two', 'Two', 20)], [monday]));
  page.dispatch({ type: 'set-meta', patch: { name: 'Half finished' } });
  page.openSavedSheet(monday);
  page.patchSheet({ footer: 'Not saved yet' });
  return page;
};

describe('a backup on a new phone', () => {
  it('gives back every pose, every sheet and both working documents', async () => {
    const old = await everything();
    const kv = memoryKV();
    const fresh = await openPage(kv);
    expect(fresh.restore(old.backup())).toMatchObject({ poses: 2, sheets: 1, keptBoth: 0, unreadable: 0 });
    fresh.flush();

    const after = await openPage(kv);
    expect(lists(after)).toEqual(lists(old));
    expect(serializePose(after.pose.value)).toBe(serializePose(old.pose.value));
    expect(after.sheet.value).toEqual(old.sheet.value);
    expect(after.sheetSavedAs.value).toBe('monday');
    expect(after.backup()).toBe(old.backup());
  });

  it('brings along what could not be read, raw', async () => {
    const kv = phone([storedPose('one', 'One')]);
    kv.set(STORED.sheets, 'garbage');
    kv.set(STORED.poseDraft, 'asanakit: 99');
    kv.set(`${STORED.poseDraft}.saved-as`, 'one');
    const file = (await openPage(kv)).backup();
    const fresh = await openPage(memoryKV());
    expect(fresh.restore(file).unreadable).toBe(2);
    expect(fresh.setAsideTexts(STORED.sheets)).toEqual(['garbage']);
    expect(fresh.quarantined(STORED.poseDraft)).toEqual([{ key: STORED.poseDraft, text: 'asanakit: 99', savedAs: 'one' }]);
    expect(fresh.restore(file).unreadable).toBe(0);
  });

  it('keeps two equal poses with different ids', async () => {
    const twins = [storedPose('one', 'Same'), storedPose('one-2', 'Same')];
    const file = (await openPage(phone(twins))).backup();
    const fresh = await openPage(memoryKV());
    fresh.restore(file);
    expect(fresh.collection.myPoses.value).toEqual(twins);
  });
});

describe('restoring twice', () => {
  it('adds nothing the second time after conflicts', async () => {
    const file = (await everything()).backup();
    const page = await openPage(phone([storedPose('one', 'Mine', 70)], [storedSheet('monday', 'Other Monday')]));
    page.dispatch({ type: 'set-root', field: 'yaw', value: 30 });
    page.patchSheet({ name: 'In progress' });
    page.restore(file);
    const once = lists(page);
    expect(page.restore(file)).toMatchObject({ poses: 0, sheets: 0, keptBoth: 0, unreadable: 0 });
    expect(lists(page)).toEqual(once);
  });

  it('adds nothing after the restored working documents were saved', async () => {
    const file = (await everything()).backup();
    const page = await openPage(memoryKV());
    page.restore(file);
    page.savePose();
    page.loadPose(page.blankPose());
    page.dispatch({ type: 'set-root', field: 'yaw', value: 30 });
    page.loadSheet({ ...page.sheet.value }, null);
    page.saveSheet();
    page.loadSheet({ ...page.blankSheet(), name: 'Next one' });
    const saved = lists(page);
    page.restore(file);
    expect(lists(page)).toEqual(saved);
  });
});

describe('a conflict', () => {
  const [here, there] = [storedPose('x', 'Here', 70), storedPose('x', 'There', 20)];

  it('keeps both poses, and every sheet shows the pose it showed before', async () => {
    const file = (await openPage(phone([there], [storedSheet('there', 'There sheet', [poseIn(there)])]))).backup();
    const page = await openPage(phone([here], [storedSheet('here', 'Here sheet', [poseIn(here)])]));
    expect(page.restore(file)).toMatchObject({ poses: 1, sheets: 1, keptBoth: 1 });
    expect(page.collection.myPoses.value.map((p) => p.id)).toEqual(['x', 'x-2']);
    expect(names(page.collection.myPoses.value)).toEqual(['Here', 'There (from backup)']);
    expect(page.collection.mySheets.value.map((s) => drawn(page, s))).toEqual([['Here 70'], ['There 20']]);
  });

  it('keeps both sheets with one id', async () => {
    const file = (await openPage(phone([], [storedSheet('monday', 'Monday')]))).backup();
    const page = await openPage(phone([], [storedSheet('monday', 'Monday', ['balasana'])]));
    page.restore(file);
    expect(page.collection.mySheets.value.map((s) => [s.id, s.spec.id, s.name])).toEqual([
      ['monday', 'monday', 'Monday'], ['monday-2', 'monday-2', 'Monday (from backup)'],
    ]);
  });

  it('keeps both sheets when they look alike but mean different poses', async () => {
    const file = (await openPage(phone([there], [storedSheet('s', 'Sheet', [poseIn(there)])]))).backup();
    const page = await openPage(phone([here], [storedSheet('s', 'Sheet', [poseIn(here)])]));
    page.restore(file);
    expect(page.collection.mySheets.value.map((s) => drawn(page, s))).toEqual([['Here 70'], ['There 20']]);
  });

  it('does not change a sheet here that uses the library pose, when a restored pose has that id', async () => {
    const file = (await openPage(phone([storedPose('tadasana', 'My mountain', 20)]))).backup();
    const page = await openPage(phone([], [storedSheet('s', 'Sheet', ['tadasana'])]));
    page.addPose(0, libraryPose('tadasana'));
    const before = drawn(page, page.collection.mySheets.value[0]);
    page.restore(file);
    expect(drawn(page, page.collection.mySheets.value[0])).toEqual(before);
    expect(drawn(page, { spec: page.sheet.value })).toEqual(before);
  });

  it('never replaces the documents being worked on; those of the backup become saved entries', async () => {
    const file = (await everything()).backup();
    const page = await openPage(memoryKV());
    page.dispatch({ type: 'set-meta', patch: { name: 'Working here' } });
    page.patchSheet({ name: 'Sheet here' });
    page.restore(file);
    expect(page.pose.value.name).toBe('Working here');
    expect(page.sheet.value.name).toBe('Sheet here');
    expect(names(page.collection.myPoses.value)).toEqual(['One', 'Two', 'Half finished (from backup)']);
    expect(page.collection.mySheets.value.map((s) => s.spec.footer)).toEqual([undefined, 'Not saved yet']);
  });
});

describe('a file that cannot be restored', () => {
  it.each(['', 'not json', '[]', 'null', '{"asanakit":2}', '{"asanakit-backup":1}'])('refuses %j and changes nothing', async (text) => {
    const page = await openPage(phone([storedPose('one', 'One')]));
    const before = lists(page);
    expect(() => page.restore(text)).toThrow('"chosen.json" is not an asanakit backup. Nothing was changed.');
    expect(lists(page)).toEqual(before);
    expect(page.setAsideTexts(STORED.poses)).toEqual([]);
  });

  it('asks for a newer app when the backup is newer', async () => {
    const page = await openPage(memoryKV());
    expect(() => page.restore('{"asanakit-backup":2}')).toThrow('newer version');
  });

  it('changes nothing when the backup does not fit', async () => {
    const file = (await openPage(phone([storedPose('two', 'Two')], [storedSheet('big', 'B'.repeat(300))]))).backup();
    const kv = phone([storedPose('one', 'One')], [], limitedKV(700));
    const page = await openPage(kv);
    const before = [kv.get(STORED.poses), kv.get(STORED.sheets)];
    expect(() => page.restore(file)).toThrow('storage is full');
    expect([kv.get(STORED.poses), kv.get(STORED.sheets)]).toEqual(before);
    expect(names(page.collection.myPoses.value)).toEqual(['One']);
  });

  it('restores the good entries of a damaged backup and keeps the bad ones', async () => {
    const parsed = JSON.parse((await openPage(phone([storedPose('one', 'One')]))).backup()) as { poses: unknown[] };
    parsed.poses.push({ id: 'broken' });
    const page = await openPage(memoryKV());
    expect(page.restore(JSON.stringify(parsed))).toMatchObject({ poses: 1, unreadable: 1 });
    expect(page.setAsideTexts(STORED.poses)).toEqual(['{"id":"broken"}']);
  });

  it('keeps the text of a sheet draft it cannot read', async () => {
    const parsed = JSON.parse((await openPage(memoryKV())).backup()) as { drafts: object };
    parsed.drafts = { sheet: { yaml: 'asanakit: 1' } };
    const page = await openPage(memoryKV());
    expect(page.restore(JSON.stringify(parsed))).toMatchObject({ opened: false, unreadable: 1 });
    expect(page.setAsideTexts(STORED.sheetDraft)).toEqual(['asanakit: 1']);
  });
});

describe('what the teacher reads after a restore', () => {
  it('says what came back, or that nothing was missing', async () => {
    const { describeRestore } = await import('./restore.js');
    const file = (await openPage(phone([storedPose('one', 'One', 10)], [storedSheet('mon', 'Monday')]))).backup();
    const page = await openPage(phone([storedPose('one', 'One', 20)]));
    expect(describeRestore(page.restore(file))).toBe(
      'Backup restored. Added 1 pose and 1 sheet. '
      + '1 was different on this device. Both versions are kept, and the one from the file is marked "(from backup)".',
    );
    expect(describeRestore(page.restore(file))).toBe('Everything in this backup is already here. Nothing was added.');
  });
});

describe('asking the browser to keep the data', () => {
  it('is harmless when the browser cannot, will not or fails', async () => {
    const { askToKeepStorage } = await import('./keep-storage.js');
    await expect(askToKeepStorage(undefined)).resolves.toBe(false);
    await expect(askToKeepStorage({ persist: () => Promise.resolve(false) })).resolves.toBe(false);
    await expect(askToKeepStorage({ persist: () => Promise.reject(new Error('no')) })).resolves.toBe(false);
    await expect(askToKeepStorage({ persist: () => Promise.resolve(true) })).resolves.toBe(true);
  });
});
