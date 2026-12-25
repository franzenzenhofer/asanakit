import { describe, expect, it, vi } from 'vitest';
import { memoryKV, STORED, type KV } from './kv.js';
import { openPage } from '../../tests/open-page.js';
import { limitedKV, storedPose, storedSheet } from '../../tests/stored.js';

const store = (entries: Readonly<Record<string, string>>): KV => {
  const kv = memoryKV();
  for (const [key, value] of Object.entries(entries)) kv.set(key, value);
  return kv;
};

describe('unreadable stored data', () => {
  it('boots with garbage under every key and keeps each raw text', async () => {
    const garbage = '{"half a docu';
    const kv = store(Object.fromEntries(Object.values(STORED).map((key) => [key, garbage])));
    const page = await openPage(kv);
    expect(page.collection.myPoses.value).toEqual([]);
    expect(page.collection.mySheets.value).toEqual([]);
    expect(page.pose.value).toEqual(page.blankPose());
    expect(page.sheet.value).toEqual(page.blankSheet());
    for (const key of Object.values(STORED)) expect(kv.get(`${key}.quarantine`)).toBe(garbage);
    expect(page.unreadableFound.value).toBe(true);
  });

  it('says nothing when everything is readable', async () => {
    const page = await openPage(store({ [STORED.poses]: JSON.stringify([storedPose('one', 'One')]) }));
    expect(page.unreadableFound.value).toBe(false);
  });

  it.each(['null', '{}', '7', '"text"'])('sets %s aside where a list belongs', async (raw) => {
    const kv = store({ [STORED.poses]: raw });
    expect((await openPage(kv)).collection.myPoses.value).toEqual([]);
    expect(kv.get(`${STORED.poses}.quarantine`)).toBe(raw);
  });

  it('keeps the good entries of a list and sets each bad one aside', async () => {
    const good = [storedPose('one', 'One'), storedPose('two', 'Two')];
    const bad = [null, { id: 'x' }, { ...storedPose('old', 'Old'), yaml: 'asanakit: 99' }];
    const goodSheet = storedSheet('monday', 'Monday');
    const badSheet = { ...storedSheet('broken', 'Broken'), spec: { asanakit: 3, kind: 'sheet', id: 'broken', name: 'Broken', sections: 5 } };
    const kv = store({
      [STORED.poses]: JSON.stringify([good[0], ...bad, good[1]]),
      [STORED.sheets]: JSON.stringify([badSheet, goodSheet]),
    });
    const page = await openPage(kv);
    expect(page.collection.myPoses.value).toEqual(good);
    expect(page.collection.mySheets.value).toEqual([goodSheet]);
    expect(page.setAsideTexts(STORED.poses)).toEqual(bad.map((entry) => JSON.stringify(entry)));
    expect(page.setAsideTexts(STORED.sheets)).toEqual([JSON.stringify(badSheet)]);
    expect(JSON.parse(kv.get(STORED.poses) ?? '')).toEqual(good);
  });

  it('sets everything in another format aside, exactly as it was stored', async () => {
    const poseDraft = 'asanakit: 2\nid: old\nname: Old\n';
    const sheetDraft = 'asanakit: 2\nid: monday\nname: Monday\nposes:\n  - asanakit: 2\n    id: old\n    name: Old\n';
    const pose = JSON.stringify({ ...storedPose('old', 'Old'), yaml: poseDraft });
    const sheet = JSON.stringify({ ...storedSheet('monday', 'Monday'), spec: { asanakit: 2, id: 'monday', name: 'Monday' } });
    const kv = store({
      [STORED.poses]: `[${pose}]`, [STORED.sheets]: `[${sheet}]`, [STORED.poseDraft]: poseDraft, [STORED.sheetDraft]: sheetDraft,
    });
    const page = await openPage(kv);
    expect([page.collection.myPoses.value, page.collection.mySheets.value]).toEqual([[], []]);
    expect([page.pose.value, page.sheet.value]).toEqual([page.blankPose(), page.blankSheet()]);
    expect(Object.values(STORED).flatMap(page.setAsideTexts).sort()).toEqual([pose, sheet, poseDraft, sheetDraft].sort());
    expect(page.unreadableFound.value).toBe(true);
  });

  it('never replaces an earlier text that was set aside, nor keeps the same one twice', async () => {
    const kv = memoryKV();
    for (const raw of ['first', 'second', 'first']) {
      kv.set(STORED.poses, raw);
      await openPage(kv);
    }
    expect((await openPage(kv)).setAsideTexts(STORED.poses)).toEqual(['first', 'second']);
  });

  it('sets an unreadable draft aside together with the entry it belonged to', async () => {
    const kv = store({
      [STORED.poseDraft]: 'asanakit: 99', [`${STORED.poseDraft}.saved-as`]: 'my-warrior',
      [STORED.sheetDraft]: ': :', [`${STORED.sheetDraft}.saved-as`]: 'monday',
    });
    const page = await openPage(kv);
    expect(page.quarantined(STORED.poseDraft)).toEqual([{ key: STORED.poseDraft, text: 'asanakit: 99', savedAs: 'my-warrior' }]);
    expect(page.quarantined(STORED.sheetDraft)).toEqual([{ key: STORED.sheetDraft, text: ': :', savedAs: 'monday' }]);
    expect(kv.get(STORED.poseDraft)).toBeNull();
    expect(kv.get(`${STORED.poseDraft}.saved-as`)).toBeNull();
    expect(page.poseSavedAs.value).toBeNull();
  });

  it('still saves beside what was set aside', async () => {
    const kv = store({ [STORED.poses]: 'garbage', [STORED.poseDraft]: 'garbage' });
    const page = await openPage(kv);
    page.dispatch({ type: 'set-root', field: 'yaw', value: 30 });
    page.savePose();
    page.flush();
    const after = await openPage(kv);
    expect(after.collection.myPoses.value).toHaveLength(1);
    expect(after.poseSavedAs.value).toBe('my-asana');
    expect(after.setAsideTexts(STORED.poseDraft)).toEqual(['garbage']);
  });
});

describe('storage that is full', () => {
  it('has room to set aside, because the text only moves', async () => {
    const garbage = 'x'.repeat(1000);
    const kv = limitedKV(1100);
    kv.set(STORED.poses, garbage);
    const page = await openPage(kv);
    expect(page.setAsideTexts(STORED.poses)).toEqual([garbage]);
  });

  it('leaves unreadable texts in place when nothing fits, and no edit writes over them', async () => {
    const garbage = 'x'.repeat(500);
    const kv = limitedKV(1000 + STORED.poses.length + STORED.poseDraft.length);
    kv.set(STORED.poses, garbage);
    kv.set(STORED.poseDraft, garbage);
    const page = await openPage(kv);
    expect(page.collection.myPoses.value).toEqual([]);
    page.dispatch({ type: 'set-root', field: 'yaw', value: 30 });
    expect(() => page.savePose()).toThrow('storage is full');
    expect(() => page.flush()).toThrow('storage is full');
    expect(kv.get(STORED.poses)).toBe(garbage);
    expect(kv.get(STORED.poseDraft)).toBe(garbage);
    expect(page.unreadableFound.value).toBe(true);
  });

  it('tells when an autosave fails, and stops telling when it works again', async () => {
    const kv = limitedKV(400);
    const page = await openPage(kv);
    page.patchSheet({ footer: 'long '.repeat(200) });
    await vi.waitFor(() => expect(page.writeFailed.value).toBe(true), { timeout: 3000 });
    page.patchSheet({ footer: 'short' });
    page.flush();
    expect(page.writeFailed.value).toBe(false);
    expect((await openPage(kv)).sheet.value.footer).toBe('short');
  });

  it('writes the other draft when one does not fit', async () => {
    const kv = limitedKV(600);
    const page = await openPage(kv);
    page.dispatch({ type: 'set-meta', patch: { description: 'long '.repeat(200) } });
    page.patchSheet({ name: 'Fits' });
    expect(() => page.flush()).toThrow('storage is full');
    expect((await openPage(kv)).sheet.value.name).toBe('Fits');
  });

  it('does not list a document that was not stored', async () => {
    const page = await openPage(limitedKV(50));
    expect(() => page.saveSheet()).toThrow('storage is full');
    expect(page.collection.mySheets.value).toEqual([]);
    expect(page.sheetSavedAs.value).toBeNull();
    expect(page.writeFailed.value).toBe(true);
    page.dismissWriteFailure();
    expect(page.writeFailed.value).toBe(false);
  });
});
