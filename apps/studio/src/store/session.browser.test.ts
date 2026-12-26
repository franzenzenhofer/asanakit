import { randomBytes } from 'node:crypto';
import type { Browser, BrowserContext } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { launch } from '../../tests/browser/chromium.js';
import { bend, openSessionIn, openSessionTab, rename, rested, stateOf, tell, writesOf } from '../../tests/browser/session-tab.js';
import { askDatabase, openStoreIn, openTab } from '../../tests/browser/store-tab.js';
import { limitStorage, secureStudio } from '../../tests/browser/studio.js';
import { bundledText, libraryHash, mine, poseText, sheetText, variationText } from '../../tests/store-documents.js';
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

const textOf = async (id: string): Promise<string | undefined> => (await store.read('pose', id))?.text;

const all = async (): Promise<readonly StoredObject[]> => (await store.list()).objects;

const upTo = (count: number): number[] => Array.from({ length: count }, (_, n) => n + 1);

describe('a gesture', () => {
  it('of 30 events is one undo step, and nothing is stored while it moves', async () => {
    const tree = await add(treeText(0));
    const { session, page } = await openSessionTab(context, 'pose', tree);
    await tell(session, 'beginGesture');
    for (const knee of upTo(30)) {
      await bend(session, knee);
      await page.waitForTimeout(20);
    }
    expect([await writesOf(page), await textOf('tree')]).toEqual([{ all: 0, atOnce: 0 }, tree.text]);
    await tell(session, 'endGesture');
    expect((await rested(session)).stored?.text).toContain('shinL: 30\n');
    expect(await writesOf(page)).toEqual({ all: 1, atOnce: 1 });
    expect(await tell(session, 'undo')).toMatchObject({ canUndo: false, canRedo: true, document: { figure: { joints: { shinL: 0 } } } });
    await rested(session);
    expect(await textOf('tree')).toBe(tree.text);
    expect(await tell(session, 'redo')).toMatchObject({ canUndo: true, canRedo: false, document: { figure: { joints: { shinL: 30 } } } });
  });

  it('gives every event the document it began with', async () => {
    const { session } = await openSessionTab(context, 'pose', await add(treeText(5)));
    await tell(session, 'beginGesture');
    const knees = await session.evaluate((inPage) => {
      const starts: unknown[] = [];
      for (const shinL of [10, 20]) {
        inPage.change((pose, start) => {
          starts.push(start.figure?.joints?.shinL);
          return { ...pose, figure: { joints: { shinL } } };
        });
      }
      return starts;
    });
    expect(knees).toEqual([5, 5]);
  });
});

describe('storing', () => {
  it('a tab that is closed one second after an edit loses nothing, also in the middle of a gesture', async () => {
    const [tree] = [await add(treeText(0)), await add(poseText('palm', 'Palm', 0))];
    const first = await openSessionTab(context, 'pose', tree);
    await bend(first.session, 40);
    await first.page.waitForTimeout(1000);
    await first.page.close();
    expect(await textOf('tree')).toContain('shinL: 40\n');
    const second = await openSessionTab(context, 'pose', await store.read('pose', 'palm') as StoredObject);
    await tell(second.session, 'beginGesture');
    await bend(second.session, 10, 20);
    await second.page.waitForTimeout(1000);
    await second.page.close();
    expect(await textOf('palm')).toContain('shinL: 20\n');
  });

  it.each(['pagehide', 'visibilitychange'])('is asked for at once when the page is hidden, which "%s" tells', async (event) => {
    const { session, page } = await openSessionTab(context, 'pose', await add(treeText(0)));
    await bend(session, 40);
    await page.evaluate((name) => {
      // No page of a headless browser is ever hidden, so the test says it for the browser.
      Object.defineProperty(document, 'visibilityState', { value: 'hidden' });
      (name === 'pagehide' ? window : document).dispatchEvent(new Event(name));
    }, event);
    await page.waitForTimeout(50);
    expect(await writesOf(page)).toMatchObject({ all: 1 });
  });

  it('is never done twice at once, and the last state wins', async () => {
    const { session, page } = await openSessionTab(context, 'pose', await add(treeText(0)));
    await session.evaluate(async (inPage) => {
      for (let shinL = 1; shinL <= 40; shinL += 1) {
        inPage.change((pose) => ({ ...pose, figure: { joints: { shinL } } }));
        void inPage.save();
        await new Promise((resolve) => setTimeout(resolve, shinL % 5));
      }
    });
    expect(await rested(session)).toMatchObject({ saving: 'saved' });
    expect(await writesOf(page)).toMatchObject({ atOnce: 1 });
    expect(await textOf('tree')).toContain('shinL: 40\n');
    expect(await all()).toHaveLength(1);
  });

  it('an undo while the edit is being written is what stays', async () => {
    const tree = await add(treeText(0));
    const { session } = await openSessionTab(context, 'pose', tree);
    const saving = await session.evaluate((inPage) => {
      inPage.change((pose) => ({ ...pose, figure: { joints: { shinL: 50 } } }));
      void inPage.save();
      inPage.undo();
      const during = inPage.state.saving;
      return inPage.close().then((after) => [during, after.saving]);
    });
    expect(saving).toEqual(['waiting', 'saved']);
    expect(await textOf('tree')).toBe(tree.text);
  });

  it('of an asana that is not valid at the moment fails, and the next edit is stored', async () => {
    const { session } = await openSessionTab(context, 'pose', await add(treeText(0)));
    await rename(session, '');
    expect(await rested(session)).toMatchObject({ saving: 'failed', fault: { code: 'not-a-document' }, document: { name: '' } });
    await rename(session, 'Tall tree');
    expect(await tell(session, 'save')).toMatchObject({ saving: 'saved', stored: { id: 'tree', name: 'Tall tree' } });
  });

  it('of a sheet works alike, and an undo of everything brings back its text letter by letter', async () => {
    const sheet = await add(`# my own words\n${sheetText('monday', 'Monday', ['tree', 'warrior'])}`);
    const { session } = await openSessionTab(context, 'sheet', sheet);
    await rename(session, 'Tuesday');
    expect((await rested(session)).stored).toMatchObject({ kind: 'sheet', id: 'monday', name: 'Tuesday' });
    await tell(session, 'undo');
    expect((await rested(session)).stored?.text).toBe(sheet.text);
  });
});

describe('a read-only object', () => {
  it('of the library is not copied by opening it, and becomes a variation with the first change', async () => {
    const text = bundledText('tadasana');
    const { session, page } = await openSessionTab(context, 'pose', { text });
    expect(await stateOf(session)).toMatchObject({ saving: 'saved', canUndo: false });
    await tell(session, 'save');
    await page.waitForTimeout(500);
    expect(await all()).toEqual([]);
    await bend(session, 33);
    const { stored, document } = await rested(session);
    expect(await all()).toEqual([stored]);
    expect(stored).toMatchObject({ id: document.id, origin: 'made-here', base: text });
    expect(stored?.id).not.toBe('tadasana');
    expect(stored?.text).toContain(`extends:\n  id: tadasana\n  hash: ${await libraryHash('tadasana')}\n`);
    expect(stored?.text).toContain('shinL: 33\n');
  });

  it('that was received stays as it came', async () => {
    const [received] = await store.change([{ do: 'add', text: treeText(5), origin: 'received' }]);
    const { session } = await openSessionTab(context, 'pose', received);
    await bend(session, 60);
    const { stored } = await rested(session);
    expect(await store.read('pose', 'tree')).toEqual(received);
    expect(stored).toMatchObject({ name: 'Tree, variation', origin: 'made-here' });
    expect(await all()).toHaveLength(2);
  });

  it('is not copied when the first change is undone before it was stored', async () => {
    const { session, page } = await openSessionTab(context, 'pose', { text: bundledText('tadasana') });
    await bend(session, 33);
    await tell(session, 'undo');
    await page.waitForTimeout(500);
    expect([await all(), await writesOf(page)]).toEqual([[], { all: 0, atOnce: 0 }]);
  });

  it('keeps its copy through undo and redo of the first change, under one id', async () => {
    const { session } = await openSessionTab(context, 'pose', { text: bundledText('tadasana') });
    await bend(session, 33);
    const { stored: first } = await rested(session);
    await tell(session, 'undo');
    const { stored: undone, canUndo } = await rested(session);
    expect([undone?.id, canUndo]).toEqual([first?.id, false]);
    expect(undone?.hash).not.toBe(first?.hash);
    expect(undone?.text).not.toContain('figure:');
    await tell(session, 'redo');
    expect((await rested(session)).stored?.text).toBe(first?.text);
    expect(await all()).toHaveLength(1);
  });
});

describe('an own variation', () => {
  it('is changed in its place and stays a variation, also when its base is gone', async () => {
    const tree = await add(treeText(10));
    const low = await add(variationText('tree-low', 'Low tree', { base: 'tree', hash: tree.hash }));
    await store.change([{ do: 'remove', was: tree }]);
    const { session } = await openSessionTab(context, 'pose', low);
    expect(await session.evaluate(({ base }) => base?.id)).toBe('tree');
    await bend(session, 70);
    expect((await rested(session)).stored).toMatchObject({ id: 'tree-low', base: tree.text, text: `${low.text}figure:\n  joints:\n    shinL: 70\n` });
  });
});

describe('two tabs', () => {
  it('on one object do not share a place: the second one goes on in a copy, with all its steps', async () => {
    const tree = await add(treeText(0));
    const [mineTab, theirTab] = [await openSessionTab(context, 'pose', tree), await openSessionTab(context, 'pose', tree)];
    await bend(mineTab.session, 10, 20);
    await bend(theirTab.session, 70);
    await rested(theirTab.session);
    const moved = await rested(mineTab.session);
    const [winner, other] = moved.moved === undefined ? [mineTab, theirTab] : [theirTab, mineTab];
    const [won, copied] = [await stateOf(winner.session), await stateOf(other.session)];
    expect(await store.read('pose', 'tree')).toEqual(won.stored);
    expect(copied).toMatchObject({ saving: 'saved', moved: { from: { id: 'tree' }, why: 'changed-elsewhere' } });
    expect(copied.stored).toMatchObject({ name: 'Tree (copy)', id: copied.document.id });
    expect(copied.document.derivedFrom).toEqual([{ id: 'tree', name: 'Tree', hash: tree.hash }]);
    expect((await all()).map(({ text }) => /shinL: \d+/.exec(text)?.[0]).sort()).toEqual(['shinL: 20', 'shinL: 70']);
  });

  it('the copy can be undone and changed like the object before it, and stays one object', async () => {
    const tree = await add(treeText(0));
    const { session } = await openSessionTab(context, 'pose', tree);
    await bend(session, 10, 20);
    const [theirs] = await store.change([{ do: 'replace', was: tree, ...mine(treeText(70)) }]);
    const { document } = await rested(session);
    expect(await tell(session, 'undo')).toMatchObject({ document: { id: document.id, figure: { joints: { shinL: 10 } } } });
    await rested(session);
    await tell(session, 'undo');
    await bend(session, 15);
    expect((await rested(session)).stored).toMatchObject({ id: document.id });
    expect(await store.read('pose', 'tree')).toEqual(theirs);
    expect(await all()).toHaveLength(2);
  });

  it('work never replaces another document that got the id after a removal', async () => {
    const tree = await add(treeText(0));
    const { session } = await openSessionTab(context, 'pose', tree);
    await bend(session, 10);
    await rested(session);
    await store.change([{ do: 'remove', was: await store.read('pose', 'tree') as StoredObject }]);
    const other = await add(poseText('tree', 'Another document'));
    await bend(session, 20);
    const state = await rested(session);
    expect(await store.read('pose', 'tree')).toEqual(other);
    expect(state.stored?.id).not.toBe('tree');
    expect(await textOf(state.document.id)).toContain('shinL: 20\n');
  });

  it('work on an object that was removed elsewhere, or damaged, gets an object of its own', async () => {
    const [tree, palm] = [await add(treeText(0)), await add(poseText('palm', 'Palm', 0))];
    const first = await openSessionTab(context, 'pose', tree);
    await store.change([{ do: 'remove', was: tree }]);
    await bend(first.session, 10);
    expect(await rested(first.session)).toMatchObject({ saving: 'saved', moved: { why: 'gone' }, stored: { name: 'Tree (copy)' } });
    const second = await openSessionTab(context, 'pose', palm);
    await askDatabase(second.page, 'put', { ...palm, earlierHashes: 'none' });
    await bend(second.session, 10);
    expect(await rested(second.session)).toMatchObject({ saving: 'saved', moved: { why: 'unreadable' }, stored: { name: 'Palm (copy)' } });
    expect((await store.list()).unreadable).toMatchObject([{ id: 'palm' }]);
  });

  it('a copy whose new id somebody has already takes another one', async () => {
    const { session } = await openSessionTab(context, 'pose', { text: bundledText('tadasana') });
    const { id } = (await stateOf(session)).document;
    const other = await add(poseText(id, 'Another document'));
    await bend(session, 10);
    const { stored, moved, saving } = await rested(session);
    expect([saving, moved]).toEqual(['saved', undefined]);
    expect(stored?.id).not.toBe(id);
    expect(await store.read('pose', id)).toEqual(other);
  });
});

describe('storage that gets full in the middle of the work', () => {
  const words = (count: number): string => randomBytes(count / 2).toString('hex');

  it('keeps the work and its object: after making room it is stored there, and there is no second one', async () => {
    await context.close();
    context = await browser.newContext();
    const page = await context.newPage();
    await page.goto(secureStudio());
    await limitStorage(page, 1_000_000);
    store = await openStoreIn(page);
    const tree = await add(treeText(0));
    const session = await openSessionIn(page, 'pose', tree);
    await bend(session, 10);
    const before = (await rested(session)).stored;
    const description = words(3_000_000);
    await session.evaluate((inPage, text) => inPage.change((pose) => ({ ...pose, description: text })), description);
    expect(await rested(session)).toMatchObject({ saving: 'failed', fault: { code: 'storage-full' }, stored: before });
    expect(await tell(session, 'close')).toMatchObject({ saving: 'failed' });
    expect(await all()).toEqual([before]);
    // Room on the device, and not a shorter text: a refused write can keep its room on the disk, so even a short one may not fit.
    await limitStorage(page, 100_000_000);
    const { stored, saving } = await tell(session, 'save');
    expect(saving).toBe('saved');
    expect(stored?.id).toBe('tree');
    expect(stored?.text).toContain(description);
    expect(await all()).toEqual([stored]);
  });

  it('the browser asks before the tab goes, as long as the work is nowhere else', async () => {
    const { session, page } = await openSessionTab(context, 'pose', await add(treeText(0)));
    const asked: string[] = [];
    page.on('dialog', (dialog) => {
      asked.push(dialog.type());
      void dialog.dismiss();
    });
    await page.mouse.click(5, 5);
    await rename(session, '');
    await rested(session);
    const question = page.waitForEvent('dialog');
    await page.close({ runBeforeUnload: true });
    await question;
    expect(asked).toEqual(['beforeunload']);
    await rename(session, 'Tall tree');
    await tell(session, 'save');
    const closed = page.waitForEvent('close');
    await page.close({ runBeforeUnload: true });
    await closed;
    expect(asked).toHaveLength(1);
  });
});

describe('earlier versions', () => {
  const versions = async (): Promise<(string | undefined)[]> => (await store.versions('pose', 'tree')).map(({ text }) => /shinL: (\d+)/.exec(text)?.[1]);

  it('are what was there before the work and what was saved on purpose, not every state on the way', async () => {
    const tree = await add(treeText(0));
    const { session } = await openSessionTab(context, 'pose', tree);
    for (const knee of [1, 2, 3]) {
      await bend(session, knee);
      await rested(session);
    }
    expect(await versions()).toEqual(['0']);
    const { stored } = await tell(session, 'save');
    for (const knee of [4, 5]) {
      await bend(session, knee);
      await rested(session);
    }
    expect(await versions()).toEqual(['3', '0']);
    expect((await store.read('pose', 'tree'))?.earlierHashes).toEqual([tree.hash, stored?.hash]);
  });

  it('stay as they were when work is undone, however often', async () => {
    let tree = await add(treeText(100));
    for (const knee of upTo(20)) [tree] = await store.change([{ do: 'replace', was: tree, ...mine(treeText(100 + knee)) }]);
    const before = await versions();
    expect(before).toHaveLength(20);
    for (const knee of [1, 2, 3]) {
      const { session } = await openSessionTab(context, 'pose', await store.read('pose', 'tree') as StoredObject);
      await bend(session, knee);
      await rested(session);
      await tell(session, 'undo');
      await tell(session, 'close');
    }
    expect((await versions()).filter((knee) => knee !== '120')).toEqual(before);
  });

  it('are kept every ten minutes while somebody works on', async () => {
    const { session, page } = await openSessionTab(context, 'pose', await add(treeText(0)));
    const minutesLater = async (minutes: number, knee: number): Promise<void> => {
      await page.clock.setFixedTime(start + minutes * 60_000);
      await bend(session, knee);
      await rested(session);
    };
    const start = Date.now();
    await minutesLater(0, 1);
    await minutesLater(9, 2);
    expect(await versions()).toEqual(['0']);
    await minutesLater(11, 3);
    await minutesLater(12, 4);
    expect(await versions()).toEqual(['2', '0']);
  });
});

it('a session that is closed takes no more changes and says so', async () => {
  const { session } = await openSessionTab(context, 'pose', await add(treeText(0)));
  await bend(session, 10);
  expect(await tell(session, 'close')).toMatchObject({ saving: 'saved' });
  expect(await textOf('tree')).toContain('shinL: 10\n');
  await expect(bend(session, 20)).rejects.toThrow('this session is closed');
});

it('an edit cannot give the object another id', async () => {
  const { session } = await openSessionTab(context, 'pose', await add(treeText(0)));
  const turn = session.evaluate((inPage) => inPage.change((pose) => ({ ...pose, id: 'palm' })));
  await expect(turn).rejects.toThrow('an edit cannot turn "tree" into "palm"');
});
