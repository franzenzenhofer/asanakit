import { randomBytes } from 'node:crypto';
import type { Browser, BrowserContext, Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { launch } from '../../tests/browser/chromium.js';
import { askDatabase, openStoreIn, openTab } from '../../tests/browser/store-tab.js';
import { limitStorage, secureStudio } from '../../tests/browser/studio.js';
import { faultOf, libraryHash, mine, mixedSheetText, poseText, variationText } from '../../tests/store-documents.js';
import { drawableSheet, type DrawableSheet } from '../engine/drawable-sheet.js';
import { readWork } from '../engine/work.js';
import type { ObjectStore } from './objects.js';
import type { StoredObject } from './record.js';

const DAY = 86_400_000;

let browser: Browser;
let context: BrowserContext;
let page: Page;
let store: ObjectStore;

beforeAll(async () => {
  browser = await launch();
});

afterAll(() => browser.close());

beforeEach(async () => {
  context = await browser.newContext();
  ({ page, store } = await openTab(context));
});

afterEach(() => context.close());

const add = async (text: string): Promise<StoredObject> => (await store.change([{ do: 'add', ...mine(text) }]))[0];

const replace = async (was: StoredObject, text: string): Promise<StoredObject> => (await store.change([{ do: 'replace', was, ...mine(text) }]))[0];

const remove = async (was: StoredObject): Promise<number> => (await store.change([{ do: 'remove', was }]))[0];

/** An object with two versions behind it. */
const treeWithPast = async (): Promise<StoredObject> =>
  replace(await replace(await add(poseText('tree', 'Tree', 1)), poseText('tree', 'Tree', 2)), poseText('tree', 'Tree', 3));

describe('a deleted object', () => {
  it('waits with the time it went, and its id is free', async () => {
    const tree = await add(poseText('tree', 'Tree'));
    const number = await remove(tree);
    const [deleted] = await store.deleted();
    expect(deleted).toMatchObject({ number, object: tree });
    expect(Math.abs(Date.now() - Date.parse(deleted?.deletedAt ?? ''))).toBeLessThan(10_000);
    expect(await store.read('pose', 'tree')).toBeUndefined();
    expect(await add(poseText('tree', 'Another tree'))).toMatchObject({ earlierHashes: [] });
  });

  it('comes back as it was, with its versions in their order, also after a reload', async () => {
    const tree = await treeWithPast();
    const versions = await store.versions('pose', 'tree');
    const number = await remove(tree);
    await page.reload();
    store = await openStoreIn(page);
    await store.restore([number], 'refuse');
    expect(await store.read('pose', 'tree')).toEqual(tree);
    expect(versions).toHaveLength(2);
    expect(await store.versions('pose', 'tree')).toEqual(versions);
    expect(await store.deleted()).toEqual([]);
  });

  it('brings the base along that nobody else has any more', async () => {
    const tree = await add(poseText('tree', 'Tree'));
    const low = await add(variationText('tree-low', 'Low tree', { base: 'tree', hash: tree.hash }));
    const [, number] = await store.change([{ do: 'remove', was: tree }, { do: 'remove', was: low }]);
    await store.restore([number], 'refuse');
    expect(await store.list()).toEqual({ objects: [low], unreadable: [] });
  });

  it('comes back letter by letter when nobody can read it', async () => {
    const record = { ...await add(poseText('healthy', 'Healthy')), id: 'old', name: 'Old one', text: 'half a docu' };
    await askDatabase(page, 'put', record);
    const [was] = (await store.list()).unreadable;
    if (was === undefined) throw new Error('nothing unreadable was found');
    const [number] = await store.change([{ do: 'remove', was }]);
    expect(await store.deleted()).toMatchObject([{ number, object: { name: 'Old one', why: { code: 'format' } } }]);
    await store.restore([number], 'refuse');
    expect(await askDatabase(page, 'get', ['pose', 'old'])).toEqual(record);
  });

  it('can be restored once', async () => {
    const number = await remove(await add(poseText('tree', 'Tree')));
    await store.restore([number], 'refuse');
    expect(await faultOf(store.restore([number], 'refuse'))).toEqual({ code: 'not-deleted' });
  });

  it('does not take the place of another one of its id that was deleted before', async () => {
    await remove(await add(poseText('tree', 'First')));
    await remove(await add(poseText('tree', 'Second')));
    expect((await store.deleted()).map(({ object }) => object.name)).toEqual(['Second', 'First']);
  });
});

describe('a deleted object whose id is taken again', () => {
  it('stays where it is until somebody decides, and so do those that were to come back with it', async () => {
    const number = await remove(await treeWithPast());
    const palm = await remove(await add(poseText('palm', 'Palm')));
    const present = await add(poseText('tree', 'The other tree'));
    expect(await faultOf(store.restore([palm, number], 'refuse'))).toEqual({ code: 'taken', object: { kind: 'pose', id: 'tree', name: 'The other tree' } });
    expect((await store.list()).objects).toEqual([present]);
    expect(await store.deleted()).toHaveLength(2);
  });

  it('changes places with the one that has it, and both keep their versions', async () => {
    const tree = await treeWithPast();
    const versions = await store.versions('pose', 'tree');
    const number = await remove(tree);
    const present = await replace(await add(poseText('tree', 'New', 7)), poseText('tree', 'The other tree', 8));
    await store.restore([number], 'exchange');
    expect((await store.list()).objects).toEqual([tree]);
    expect(await store.versions('pose', 'tree')).toEqual(versions);
    const [other] = await store.deleted();
    expect(other?.object).toEqual(present);
    await store.restore([other?.number ?? 0], 'exchange');
    expect((await store.list()).objects).toEqual([present]);
    expect(await store.versions('pose', 'tree')).toMatchObject([{ name: 'New' }]);
  });
});

it('at the start those go that were deleted more than 30 days ago, and no others', async () => {
  const old = await remove(await treeWithPast());
  const recent = await remove(await add(poseText('palm', 'Palm')));
  const deletedDaysAgo = async (number: number, days: number): Promise<void> => {
    const record = await askDatabase(page, 'get', number, 'deleted') as object;
    await askDatabase(page, 'put', { ...record, deletedAt: new Date(Date.now() - days * DAY).toISOString() }, 'deleted');
  };
  await deletedDaysAgo(old, 30.1);
  await deletedDaysAgo(recent, 29.9);
  expect(await store.deleted()).toHaveLength(2);
  await page.reload();
  store = await openStoreIn(page);
  expect((await store.deleted()).map(({ number }) => number)).toEqual([recent]);
  expect(await askDatabase(page, 'get', old, 'deleted')).toBeUndefined();
});

it('a sheet still draws a deleted asana from its own copy, whole or as a variation', async () => {
  const [palm, tree] = [await add(poseText('palm', 'Palm')), await add(poseText('tree', 'Tree', 10))];
  const low = await add(variationText('tree-low', 'Low tree', { base: 'tree', hash: tree.hash }));
  await add(mixedSheetText({ pin: await libraryHash('tadasana'), base: tree.hash }));
  const drawn = async (): Promise<DrawableSheet> => {
    const sheet = await store.read('sheet', 'mixed');
    if (sheet === undefined) throw new Error('no sheet');
    return drawableSheet((await readWork('sheet', sheet)).document, sheet.bases ?? []);
  };
  const before = await drawn();
  expect(before).toMatchObject({ sheet: { poses: [{ id: 'tadasana' }, { id: 'palm' }, { id: 'tree-low', figure: { joints: { shinL: 10 } } }] } });
  await store.change([palm, tree, low].map((was) => ({ do: 'remove' as const, was })));
  expect((await store.list()).objects.map(({ id }) => id)).toEqual(['mixed']);
  expect(await drawn()).toEqual(before);
});

describe('storage that is full', () => {
  /** Without any pattern: the browser packs what it stores, and only the packed size counts. */
  const letters = (count: number): string => randomBytes(count / 2).toString('hex');

  it('may have no room to keep a large object, and then it can go for good', async () => {
    await context.close();
    context = await browser.newContext();
    page = await context.newPage();
    await page.goto(secureStudio());
    await limitStorage(page, 1_000_000);
    store = await openStoreIn(page);
    const fill = async (): Promise<void> => {
      for (let n = 0; n < 40; n += 1) await add(poseText(`big-${n}`, letters(100_000)));
    };
    expect(await faultOf(fill())).toEqual({ code: 'storage-full' });
    const { objects: [was, ...others] } = await store.list();
    if (was === undefined) throw new Error('nothing was stored');
    expect(await faultOf(remove(was))).toEqual({ code: 'storage-full' });
    expect(await store.read('pose', was.id)).toEqual(was);
    await store.change([{ do: 'erase', was }]);
    expect((await store.list()).objects).toEqual(others);
    expect(await store.deleted()).toEqual([]);
  });
});

it('news of every change reach this tab and the others, and a change that failed is none', async () => {
  const listen = (tab: Page): Promise<unknown> =>
    tab.evaluate(`import('/news.js').then(({ onNews }) => { window.news = 0; onNews(() => { window.news += 1; }); })`);
  const { page: other } = await openTab(context);
  await Promise.all([listen(page), listen(other)]);
  const tree = await add(poseText('tree', 'Tree'));
  await expect.poll(() => other.evaluate('window.news')).toBe(1);
  await faultOf(add(poseText('tree', 'Other tree')));
  await store.restore([await remove(tree)], 'refuse');
  await expect.poll(() => other.evaluate('window.news')).toBe(3);
  expect(await page.evaluate('window.news')).toBe(3);
});

it('says which objects there are without reading one', async () => {
  await add(poseText('tree', 'Tree'));
  await askDatabase(page, 'put', { kind: 'sheet', id: 'old', text: 'half a docu' });
  expect(await store.refs()).toEqual([{ kind: 'pose', id: 'tree' }, { kind: 'sheet', id: 'old' }]);
});
