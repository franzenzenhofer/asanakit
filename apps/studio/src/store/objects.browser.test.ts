import { randomBytes } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser, BrowserContext, Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { launch, launchWithProfile } from '../../tests/browser/chromium.js';
import { askDatabase, openStoreIn, openTab } from '../../tests/browser/store-tab.js';
import { insecureStudio, limitStorage, secureStudio } from '../../tests/browser/studio.js';
import { bundledText, faultOf, libraryHash, manyTexts, mine, mixedSheetText, poseText, sheetText, variationText } from '../../tests/store-documents.js';
import type { ObjectStore } from './objects.js';
import type { StoredObject } from './record.js';

let browser: Browser;
let context: BrowserContext;
let page: Page;
let store: ObjectStore;

beforeAll(async () => {
  browser = await launch();
});

afterAll(() => browser.close());

/** Every test has an empty browser of its own. */
beforeEach(async () => {
  context = await browser.newContext();
  ({ page, store } = await openTab(context));
});

afterEach(() => context.close());

const add = async (text: string): Promise<StoredObject> => (await store.change([{ do: 'add', ...mine(text) }]))[0];

const texts = async (): Promise<string[]> => (await store.list()).objects.map(({ text }) => text);

describe('writing and reading', () => {
  it('keeps the text letter by letter, with what is known about it, also after a reload', async () => {
    const text = poseText('tree-k7q2m', 'Tree');
    const stored = await add(text);
    expect(stored).toMatchObject({ kind: 'pose', id: 'tree-k7q2m', name: 'Tree', text, earlierHashes: [], origin: 'made-here' });
    expect(stored.hash).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(new Date(stored.createdAt).toISOString()).toBe(stored.changedAt);
    await page.reload();
    store = await openStoreIn(page);
    expect(await store.read('pose', 'tree-k7q2m')).toEqual(stored);
    expect(await store.list()).toEqual({ objects: [stored], unreadable: [] });
  });

  it('answers with nothing for an object that is not there', async () => {
    expect(await store.read('pose', 'tree')).toBeUndefined();
    expect(await store.list()).toEqual({ objects: [], unreadable: [] });
  });

  it('keeps an asana and a sheet with one id apart', async () => {
    await add(poseText('monday', 'Asana'));
    await add(sheetText('monday', 'Sheet', ['tree', 'warrior']));
    expect((await store.read('pose', 'monday'))?.name).toBe('Asana');
    expect((await store.read('sheet', 'monday'))?.name).toBe('Sheet');
  });

  it('never lets a new object take the place of another one', async () => {
    const text = poseText('tree', 'Tree');
    await add(text);
    expect(await faultOf(add(poseText('tree', 'Other tree')))).toEqual({ code: 'taken', object: { kind: 'pose', id: 'tree', name: 'Tree' } });
    expect(await texts()).toEqual([text]);
  });

  it('refuses a text that is no document, and what is there stays', async () => {
    const was = await add(poseText('tree', 'Tree'));
    expect(await faultOf(store.change([{ do: 'replace', was, ...mine('half a docu') }]))).toMatchObject({ code: 'not-a-document', object: { id: 'tree' } });
    expect(await texts()).toEqual([was.text]);
  });
});

describe('200 asanas and sheets of the size of the library', () => {
  const all = manyTexts();

  it('are the same after a reload and after the browser was closed, and one unreadable record does not hide them', async () => {
    const profile = await mkdtemp(join(tmpdir(), 'studio-profile-'));
    try {
      const before = await launchWithProfile(profile);
      const tab = await openTab(before);
      await tab.store.change(all.map((text) => ({ do: 'add', ...mine(text) })));
      await askDatabase(tab.page, 'put', { kind: 'pose', id: 'old', name: 'Old one', text: 'half a docu' });
      await tab.page.reload();
      const reloaded = await (await openStoreIn(tab.page)).list();
      await before.close();
      const after = await launchWithProfile(profile);
      const restarted = await (await openTab(after)).store.list();
      await after.close();
      expect(all).toHaveLength(200);
      expect(reloaded.objects.map(({ text }) => text).sort()).toEqual(all.toSorted());
      expect(reloaded.unreadable).toMatchObject([{ id: 'old', name: 'Old one', text: 'half a docu' }]);
      expect(restarted).toEqual(reloaded);
    } finally {
      await rm(profile, { recursive: true, force: true });
    }
  });
});

describe('replacing', () => {
  it('collects the earlier hashes, keeps the first date and takes the new name', async () => {
    const first = { ...await add(poseText('tree', 'Tree', 10)), createdAt: '2026-01-01T08:00:00.000Z' };
    await askDatabase(page, 'put', first);
    const [second] = await store.change([{ do: 'replace', was: first, ...mine(poseText('tree', 'Tree', 20)) }]);
    const [third] = await store.change([{ do: 'replace', was: second, ...mine(poseText('tree', 'Tall tree', 20)) }]);
    expect(third).toMatchObject({ name: 'Tall tree', earlierHashes: [first.hash, second.hash], createdAt: first.createdAt });
    expect(await store.read('pose', 'tree')).toEqual(third);
  });
});

describe('earlier versions', () => {
  const replace = async (was: StoredObject, text: string): Promise<StoredObject> => (await store.change([{ do: 'replace', was, ...mine(text) }]))[0];

  it('are the last 20 of 22 and one more for the last step to be taken back, newest first, and all 22 hashes stay', async () => {
    const states = [await add(poseText('tree', 'Tree', 0))];
    for (let knee = 1; knee <= 22; knee += 1) states.push(await replace(states.at(-1) as StoredObject, poseText('tree', 'Tree', knee)));
    const versions = await store.versions('pose', 'tree');
    expect(versions.map(({ text }) => text)).toEqual(states.slice(1, 22).reverse().map(({ text }) => text));
    expect((await store.read('pose', 'tree'))?.earlierHashes).toEqual(states.slice(0, 22).map(({ hash }) => hash));
  });

  it('and the object itself are what they were after a step was taken back, however many there are', async () => {
    let before = await add(poseText('tree', 'Tree', 0));
    for (let knee = 1; knee <= 20; knee += 1) before = await replace(before, poseText('tree', 'Tree', knee));
    const versions = await store.versions('pose', 'tree');
    const now = await replace(before, poseText('tree', 'Tree', 90));
    const [declined] = await store.change([{ do: 'decline', was: now, declined: ['one'] }]);
    expect(await store.change([{ do: 'take-back', was: declined, before }])).toEqual([{ ...before, declined: ['one'] }]);
    expect(await store.versions('pose', 'tree')).toEqual(versions);
  });

  it('of a step that somebody went on from are not touched by taking it back', async () => {
    const before = await add(poseText('tree', 'Tree', 0));
    const now = await replace(before, poseText('tree', 'Tree', 1));
    await page.waitForTimeout(5);
    const again = await replace(await replace(now, poseText('tree', 'Tree', 2)), now.text);
    expect(await faultOf(store.change([{ do: 'take-back', was: now, before }]))).toMatchObject({ code: 'changed-elsewhere' });
    expect(await store.read('pose', 'tree')).toEqual(again);
  });

  it('belong to one object, and go with it', async () => {
    const tree = await replace(await add(poseText('tree', 'Tree', 1)), poseText('tree', 'Tree', 2));
    await replace(await add(poseText('palm', 'Palm', 1)), poseText('palm', 'Palm', 2));
    await store.change([{ do: 'remove', was: tree }, { do: 'add', ...mine(poseText('tree', 'Another document')) }]);
    expect(await store.versions('pose', 'tree')).toEqual([]);
    expect(await store.versions('pose', 'palm')).toHaveLength(1);
  });

  it('do not hold a state that was amended', async () => {
    const was = await add(poseText('tree', 'Tree', 1));
    const [amended] = await store.change([{ do: 'amend', was, ...mine(poseText('tree', 'Tree', 2)) }]);
    expect(amended).toMatchObject({ text: poseText('tree', 'Tree', 2), earlierHashes: [], createdAt: was.createdAt });
    expect(await store.versions('pose', 'tree')).toEqual([]);
  });

  it('can be restored, a variation too when its base is nowhere else any more', async () => {
    const tree = await add(poseText('tree', 'Tree', 10));
    const low = await add(variationText('tree-low', 'Low tree', { base: 'tree', hash: tree.hash }));
    await store.change([{ do: 'remove', was: tree }]);
    const whole = await replace(low, poseText('tree-low', 'Whole now'));
    const [version] = await store.versions('pose', 'tree-low');
    if (version === undefined) throw new Error('no version');
    const [restored] = await store.change([{ do: 'replace', was: whole, ...mine(version.text), base: version.base ?? '' }]);
    expect(restored).toMatchObject({ text: low.text, hash: low.hash, base: tree.text, earlierHashes: [low.hash, whole.hash] });
    expect((await store.versions('pose', 'tree-low')).map(({ name }) => name)).toEqual(['Whole now', 'Low tree']);
  });

  it('are not kept of a change that failed', async () => {
    const was = await add(poseText('tree', 'Tree'));
    await faultOf(store.change([{ do: 'replace', was, ...mine(poseText('tree', 'Tree', 2)) }, { do: 'add', ...mine(poseText('tree', 'Tree', 3)) }]));
    expect(await store.versions('pose', 'tree')).toEqual([]);
  });
});

it('a no to a newer drawing changes nothing else, and stays with the object', async () => {
  const was = await add(poseText('tree', 'Tree', 1));
  const [now] = await store.change([{ do: 'decline', was, declined: ['one'] }]);
  expect(now).toEqual({ ...was, declined: ['one'] });
  expect(await store.versions('pose', 'tree')).toEqual([]);
  const [later] = await store.change([{ do: 'replace', was: now, ...mine(poseText('tree', 'Tree', 2)) }]);
  expect(later.declined).toEqual(['one']);
  expect(await faultOf(store.change([{ do: 'decline', was, declined: [] }]))).toMatchObject({ code: 'changed-elsewhere' });
});

describe('several changes at once', () => {
  it('are done in their order', async () => {
    const tree = await add(poseText('tree', 'Tree'));
    const [gone, again] = await store.change([{ do: 'remove', was: tree }, { do: 'add', ...mine(poseText('tree', 'New tree')) }]);
    expect(await store.deleted()).toMatchObject([{ number: gone, object: { name: 'Tree' } }]);
    expect(again).toMatchObject({ name: 'New tree', earlierHashes: [] });
    expect((await store.list()).objects).toEqual([again]);
  });

  it('are all undone when one is refused', async () => {
    const tree = await add(poseText('tree', 'Tree'));
    const refused = store.change([
      { do: 'add', ...mine(poseText('palm', 'Palm')) }, { do: 'remove', was: tree }, { do: 'add', ...mine(poseText('palm', 'Second palm')) },
    ]);
    expect(await faultOf(refused)).toMatchObject({ code: 'taken', object: { name: 'Palm' } });
    expect((await store.list()).objects).toEqual([tree]);
  });
});

describe('two tabs', () => {
  let other: ObjectStore;

  beforeEach(async () => {
    other = (await openTab(context)).store;
  });

  it('a tab with an old copy does not write over what the other tab stored', async () => {
    const was = await add(poseText('tree', 'Tree', 10));
    const [theirs] = await other.change([{ do: 'replace', was, ...mine(poseText('tree', 'Their tree', 20)) }]);
    const changedElsewhere = { code: 'changed-elsewhere', object: { kind: 'pose', id: 'tree', name: 'Their tree' } };
    expect(await faultOf(store.change([{ do: 'replace', was, ...mine(poseText('tree', 'My tree', 30)) }]))).toEqual(changedElsewhere);
    expect(await faultOf(store.change([{ do: 'remove', was }]))).toEqual(changedElsewhere);
    expect((await store.list()).objects).toEqual([theirs]);
  });

  it('a tab with an old copy does not write over another document that got the id after a removal', async () => {
    const was = await add(poseText('tree', 'Tree'));
    await other.change([{ do: 'remove', was }]);
    expect(await faultOf(store.change([{ do: 'replace', was, ...mine(poseText('tree', 'Tree', 50)) }]))).toEqual({
      code: 'gone', object: { kind: 'pose', id: 'tree', name: 'Tree' },
    });
    const [another] = await other.change([{ do: 'add', ...mine(poseText('tree', 'Another document')) }]);
    expect(await faultOf(store.change([{ do: 'replace', was, ...mine(poseText('tree', 'Tree', 50)) }]))).toMatchObject({ code: 'changed-elsewhere' });
    expect((await store.list()).objects).toEqual([another]);
  });

  it('a tab notices a change that the hash leaves out', async () => {
    const was = await add(poseText('tree', 'Tree'));
    const [theirs] = await other.change([{ do: 'replace', was, ...mine(`${was.text}x-note: for Monday\n`) }]);
    expect(theirs.hash).toBe(was.hash);
    expect(await faultOf(store.change([{ do: 'replace', was, ...mine(poseText('tree', 'Tree', 50)) }]))).toMatchObject({ code: 'changed-elsewhere' });
  });

  it('of two saves at the same moment one is stored and the other is told', async () => {
    const was = await add(poseText('tree', 'Tree'));
    const saves = await Promise.allSettled([store, other].map((tab, index) => tab.change([{ do: 'replace', was, ...mine(poseText('tree', `Tab ${index}`)) }])));
    expect(saves.map(({ status }) => status).sort()).toEqual(['fulfilled', 'rejected']);
    expect(saves.find(({ status }) => status === 'rejected')).toMatchObject({ reason: { fault: { code: 'changed-elsewhere' } } });
  });
});

describe('a record that cannot be read', () => {
  const oldFormat = poseText('old', 'Old one').replace('asanakit: 4', 'asanakit: 3');

  const plant = async (changes: object): Promise<object> => {
    const record = { ...await add(poseText('healthy', 'Healthy')), id: 'old', name: 'Old one', ...changes };
    await askDatabase(page, 'put', record);
    return record;
  };

  it('is named with its text, and the others load', async () => {
    const stored = await plant({ text: oldFormat });
    const { objects, unreadable } = await store.list();
    expect(objects.map(({ id }) => id)).toEqual(['healthy']);
    expect(unreadable).toMatchObject([{ kind: 'pose', id: 'old', name: 'Old one', text: oldFormat, stored, why: { code: 'format' } }]);
    expect(await faultOf(store.read('pose', 'old'))).toEqual({ code: 'unreadable', object: unreadable[0] });
  });

  it('stays as it is: nothing is written over it', async () => {
    const stored = await plant({ text: oldFormat });
    expect(await faultOf(add(poseText('old', 'New one')))).toMatchObject({ code: 'taken', object: { name: 'Old one' } });
    expect(await askDatabase(page, 'get', ['pose', 'old'])).toEqual(stored);
  });

  it('is not replaced either when only its other fields were damaged after it was read', async () => {
    const was = await add(poseText('tree', 'Tree'));
    await askDatabase(page, 'put', { ...was, earlierHashes: 'none' });
    const fault = await faultOf(store.change([{ do: 'replace', was, ...mine(poseText('tree', 'Tree', 50)) }]));
    expect(fault).toMatchObject({ code: 'unreadable', object: { id: 'tree', text: was.text, why: { code: 'damaged-record' } } });
  });

  it('goes only when it is removed itself', async () => {
    await plant({ text: 7 });
    const [was] = (await store.list()).unreadable;
    if (was === undefined) throw new Error('nothing unreadable was found');
    await store.change([{ do: 'remove', was }]);
    expect((await store.list()).unreadable).toEqual([]);
  });
});

describe('a variation', () => {
  const reopen = async (): Promise<void> => {
    await page.reload();
    store = await openStoreIn(page);
  };

  const ofLibrary = async (): Promise<string> => variationText('my-mountain', 'My mountain', { base: 'tadasana', hash: await libraryHash('tadasana') });

  it('of a bundled asana is stored with it and is the same after a reload', async () => {
    const stored = await add(await ofLibrary());
    expect(stored).toMatchObject({ id: 'my-mountain', text: await ofLibrary(), base: bundledText('tadasana') });
    expect(stored.hash).not.toBe(await libraryHash('tadasana'));
    await reopen();
    expect(await store.list()).toEqual({ objects: [stored], unreadable: [] });
  });

  it('of an own asana stays as it is when that one changes and when it goes, and can still be changed', async () => {
    const tree = await add(poseText('tree', 'Tree', 10));
    const low = await add(variationText('tree-low', 'Low tree', { base: 'tree', hash: tree.hash }));
    expect(low.base).toBe(tree.text);
    const [later] = await store.change([{ do: 'replace', was: tree, ...mine(poseText('tree', 'Tree', 20)) }]);
    await reopen();
    expect(await store.read('pose', 'tree-low')).toEqual(low);
    await store.change([{ do: 'remove', was: later }]);
    await reopen();
    expect(await store.list()).toEqual({ objects: [low], unreadable: [] });
    const [changed] = await store.change([{ do: 'replace', was: low, ...mine(`${low.text}tags: [morning]\n`) }]);
    expect(changed).toMatchObject({ base: tree.text, earlierHashes: [low.hash] });
    const [copy] = await store.change([{ do: 'add', ...mine(variationText('tree-copy', 'Copy', { base: 'tree', hash: tree.hash })), base: low.base ?? '' }]);
    expect(copy.base).toBe(tree.text);
  });

  it('is refused when its base is not here, or here in another version', async () => {
    const tree = await add(poseText('tree', 'Tree', 10));
    const [later] = await store.change([{ do: 'replace', was: tree, ...mine(poseText('tree', 'Tree', 20)) }]);
    const refused = (id: string) => faultOf(add(variationText('low', 'Low', { base: id, hash: tree.hash })));
    expect(await refused('palm')).toEqual({ code: 'not-a-document', why: { code: 'base-missing', name: 'Low', base: 'palm' } });
    expect(await refused('tree')).toEqual({
      code: 'not-a-document', why: { code: 'base-changed', name: 'Low', base: 'tree', hash: tree.hash, found: later.hash },
    });
    expect(await refused('tadasana')).toMatchObject({ why: { code: 'base-changed', found: await libraryHash('tadasana') } });
    expect((await store.list()).objects).toEqual([later]);
  });

  it('is what loads the library, and says so when that fails', async () => {
    const loaded: string[] = [];
    page.on('requestfinished', (request) => loaded.push(request.url()));
    await reopen();
    const tree = await add(poseText('tree', 'Tree'));
    await context.setOffline(true);
    await add(variationText('tree-low', 'Low tree', { base: 'tree', hash: tree.hash }));
    expect(await faultOf(add(await ofLibrary()))).toMatchObject({ code: 'library-failed' });
    await context.setOffline(false);
    await reopen();
    await page.waitForLoadState('networkidle');
    const again = loaded.length;
    await add(await ofLibrary());
    const [library, ...others] = loaded.slice(again);
    expect(others).toEqual([]);
    expect(loaded.slice(0, again)).not.toContain(library);
  });
});

it('a sheet with a pin, a whole asana and a variation is the same after a reload, whatever happens to the asana the variation was made from', async () => {
  const tree = await add(poseText('tree', 'Tree', 10));
  const text = mixedSheetText({ pin: await libraryHash('tadasana'), base: tree.hash });
  const sheet = await add(text);
  expect(sheet).toMatchObject({ kind: 'sheet', id: 'mixed', text, bases: [tree.text] });
  await store.change([{ do: 'remove', was: tree }]);
  await page.reload();
  store = await openStoreIn(page);
  expect(await store.read('sheet', 'mixed')).toEqual(sheet);
  expect(await store.list()).toEqual({ objects: [sheet], unreadable: [] });
  const [changed] = await store.change([{ do: 'replace', was: sheet, ...mine(text.replace('name: Mixed', 'name: Evening')) }]);
  expect(changed).toMatchObject({ name: 'Evening', bases: [tree.text], earlierHashes: [sheet.hash] });
  expect(await faultOf(add(text.replace('id: mixed', 'id: other').replace(/tadasana, hash: \S+/, 'tadasana')))).toEqual({
    code: 'not-a-document', why: { code: 'pose-not-pinned', name: 'Mixed', pose: 'tadasana' },
  });
});

describe('storage that is full', () => {
  /** Without any pattern: the browser packs what it stores, and only the packed size counts. */
  const letters = (count: number): string => `Tree ${randomBytes(count / 2).toString('hex')}`;

  beforeEach(async () => {
    await context.close();
    context = await browser.newContext();
    page = await context.newPage();
    await page.goto(secureStudio());
    await limitStorage(page, 1_000_000);
    store = await openStoreIn(page);
  });

  it('says so and changes nothing, also of the changes that did fit', async () => {
    const was = await add(poseText('tree', 'Tree'));
    const long = mine(poseText('tree', letters(2_000_000)));
    expect(await faultOf(store.change([{ do: 'add', ...mine(poseText('palm', 'Palm')) }, { do: 'replace', was, ...long }]))).toEqual({ code: 'storage-full' });
    expect((await store.list()).objects).toEqual([was]);
  });

  it('still lets a healthy object go for good beside an unreadable one, and still names the unreadable one', async () => {
    const was = await add(poseText('tree', 'Tree'));
    await askDatabase(page, 'put', { ...was, id: 'old', name: 'Old one', text: 'half a docu' });
    const fill = async (): Promise<void> => {
      for (let n = 0; n < 40; n += 1) await add(poseText(`big-${n}`, letters(100_000)));
    };
    expect(await faultOf(fill())).toEqual({ code: 'storage-full' });
    await store.change([{ do: 'erase', was }]);
    const { objects, unreadable } = await store.list();
    expect(objects.length).toBeGreaterThan(0);
    expect(objects.every(({ id }) => id.startsWith('big-'))).toBe(true);
    expect(unreadable).toMatchObject([{ name: 'Old one', text: 'half a docu' }]);
  });
});

describe('opening', () => {
  it('begins empty where a Studio of another format was, and says nothing about it', async () => {
    const fresh = await browser.newContext();
    const tab = await fresh.newPage();
    await tab.goto(secureStudio());
    const stores = await tab.evaluate(() => new Promise((resolve) => {
      // The page has made its own already.
      indexedDB.deleteDatabase('asanakit-studio');
      const request = indexedDB.open('asanakit-studio', 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore('objects', { keyPath: ['kind', 'id'] }).put({ kind: 'pose', id: 'old', text: 'asanakit: 3' });
        request.result.createObjectStore('forgotten');
      };
      request.onsuccess = () => { resolve([...request.result.objectStoreNames]); request.result.close(); };
    }));
    expect(stores).toEqual(['forgotten', 'objects']);
    expect(await (await openStoreIn(tab)).list()).toEqual({ objects: [], unreadable: [] });
    await fresh.close();
  });

  it('fails at once in a page that the browser does not trust', async () => {
    await page.goto(insecureStudio());
    expect(await faultOf(openStoreIn(page))).toEqual({ code: 'insecure-page' });
  });

  it('fails at once when the browser does not give the database', async () => {
    const fresh = await browser.newContext();
    const tab = await fresh.newPage();
    await tab.goto(secureStudio());
    await tab.evaluate(() => new Promise((resolve) => {
      const request = indexedDB.open('asanakit-studio', 1_000_000);
      request.onsuccess = () => { request.result.close(); resolve(undefined); };
    }));
    expect(await faultOf(openStoreIn(tab))).toMatchObject({ code: 'storage-failed', reason: expect.stringContaining('VersionError') as string });
    await fresh.close();
  });
});
