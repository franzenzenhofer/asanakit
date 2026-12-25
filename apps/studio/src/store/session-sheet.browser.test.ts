import type { Browser, BrowserContext } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { launch } from '../../tests/browser/chromium.js';
import { openSessionTab, putIn, rename, rested, takeOut, tell } from '../../tests/browser/session-tab.js';
import { openTab } from '../../tests/browser/store-tab.js';
import { faultOf, libraryHash, mine, mixedSheetText, poseText, sheetText } from '../../tests/store-documents.js';
import type { ObjectStore } from './objects.js';
import type { StoredObject } from './record.js';

let browser: Browser;
let context: BrowserContext;
/** The store in a tab of its own, which looks at what the sessions of the other tabs have stored. */
let store: ObjectStore;

beforeAll(async () => {
  browser = await launch();
});

afterAll(() => browser.close());

beforeEach(async () => {
  context = await browser.newContext();
  store = (await openTab(context)).store;
});

afterEach(() => context.close());

const add = async (text: string): Promise<StoredObject> => (await store.change([{ do: 'add', ...mine(text) }]))[0];

const treeText = (knee: number): string => poseText('tree', 'Tree', knee);

describe('a sheet with a variation whose original is gone', () => {
  let original: string;

  const lowTree = (hash: string | undefined) => ({ id: 'tree-low', name: 'Low tree', extends: { id: 'tree', hash: hash as `sha256:${string}` } });

  /** The sheet as somebody keeps it, while nobody but its own record has the asana that `tree-low` was made from. */
  const orphaned = async (origin: 'made-here' | 'received' = 'made-here'): Promise<StoredObject> => {
    const tree = await add(treeText(10));
    original = tree.text;
    const text = mixedSheetText({ pin: await libraryHash('tadasana'), base: tree.hash });
    const [sheet] = await store.change([{ do: 'add', text, origin }, { do: 'remove', was: tree }]);
    return sheet;
  };

  it('that was received is copied by the first change, together with the base', async () => {
    const received = await orphaned('received');
    const { session } = await openSessionTab(context, 'sheet', received);
    await rename(session, 'Evening');
    const { stored, saving } = await rested(session);
    expect(saving).toBe('saved');
    expect(stored).toMatchObject({ name: 'Evening', origin: 'made-here', bases: [original] });
    expect(stored?.text).toContain(`derivedFrom:\n  - id: mixed\n    name: Mixed\n    hash: ${received.hash}\n`);
    expect(await store.read('sheet', 'mixed')).toEqual(received);
  });

  it('goes on in a copy when it was changed elsewhere, also when the other tab took the variation out', async () => {
    const sheet = await orphaned();
    const { session } = await openSessionTab(context, 'sheet', sheet);
    const without = sheet.text.replace('      - pose: tree-low\n', '').replace(/ {2}- \{ id: tree-low.*\n/, '');
    const [theirs] = await store.change([{ do: 'replace', was: sheet, ...mine(without) }]);
    expect(theirs).not.toHaveProperty('bases');
    await rename(session, 'Evening');
    expect(await rested(session)).toMatchObject({
      saving: 'saved', moved: { from: { id: 'mixed' }, why: 'changed-elsewhere' },
      stored: { name: 'Evening (copy)', bases: [original] }, document: { derivedFrom: [{ id: 'mixed', hash: sheet.hash }] },
    });
    expect(await store.read('sheet', 'mixed')).toEqual(theirs);
  });

  it('can be restored from an earlier version', async () => {
    const sheet = await orphaned();
    const { session } = await openSessionTab(context, 'sheet', sheet);
    await takeOut(session, 'tree-low');
    const { stored: without } = await rested(session);
    expect(without).not.toHaveProperty('bases');
    const [version] = await store.versions('sheet', 'mixed');
    if (version === undefined || without === undefined) throw new Error('nothing to restore');
    expect(version).toMatchObject({ text: sheet.text, bases: [original] });
    expect(await faultOf(store.change([{ do: 'replace', was: without, ...mine(version.text) }]))).toMatchObject({ why: { code: 'base-missing' } });
    const [restored] = await store.change([{ do: 'replace', was: without, ...mine(version.text), bases: version.bases ?? [] }]);
    expect(restored).toMatchObject({ text: sheet.text, hash: sheet.hash, bases: [original] });
  });

  it('gets it back by an undo after the sheet was stored without it', async () => {
    const sheet = await orphaned();
    const { session } = await openSessionTab(context, 'sheet', sheet);
    await takeOut(session, 'tree-low');
    expect((await rested(session)).stored).not.toHaveProperty('bases');
    await tell(session, 'undo');
    expect(await rested(session)).toMatchObject({ saving: 'saved', stored: { text: sheet.text, bases: [original] } });
  });

  it('takes the base along when an edit puts the variation into another sheet, and through an undo and a redo', async () => {
    const sheet = await orphaned();
    const monday = await add(sheetText('monday', 'Monday', ['tree', 'warrior']));
    const { session } = await openSessionTab(context, 'sheet', monday);
    await putIn(session, lowTree(/hash: (sha256:\w+) \}, diff/.exec(sheet.text)?.[1]), [original]);
    expect(await rested(session)).toMatchObject({ saving: 'saved', stored: { id: 'monday', bases: [original] } });
    await tell(session, 'undo');
    expect((await rested(session)).stored).not.toHaveProperty('bases');
    await tell(session, 'redo');
    expect(await rested(session)).toMatchObject({ saving: 'saved', stored: { bases: [original] } });
    expect(await session.evaluate(({ bases }) => bases)).toEqual([original]);
  });

  it('remembers a base that the store has found, also when the original goes after that', async () => {
    const tree = await add(treeText(10));
    const { session } = await openSessionTab(context, 'sheet', await add(sheetText('monday', 'Monday', ['tree', 'warrior'])));
    await putIn(session, lowTree(tree.hash), []);
    expect((await rested(session)).stored).toMatchObject({ bases: [tree.text] });
    await store.change([{ do: 'remove', was: tree }]);
    await tell(session, 'undo');
    expect((await rested(session)).stored).not.toHaveProperty('bases');
    await tell(session, 'redo');
    expect(await rested(session)).toMatchObject({ saving: 'saved', stored: { bases: [tree.text] } });
  });
});
