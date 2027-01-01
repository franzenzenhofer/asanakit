import type { Browser, BrowserContext, Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { launch } from '../../tests/browser/chromium.js';
import { everythingIn } from '../../tests/browser/draft-tab.js';
import { draftOf } from '../../tests/drafts.js';
import { openTab } from '../../tests/browser/store-tab.js';
import { daySheet, stance, STANCE } from '../../tests/save-documents.js';
import { faultOf, mine } from '../../tests/store-documents.js';
import { INITIAL_SETTINGS } from '../engine/settings.js';
import type { ObjectStore } from '../store/objects.js';
import type { StoredObject } from '../store/record.js';
import { generalSheet } from './general.js';
import { planSave, undoSave, type SavePlan } from './save.js';
import { ofDraft, saveList } from './save-list.js';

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

const DAYS = ['tuesday', 'thursday', 'sunday'] as const;

const sheets = async (): Promise<readonly StoredObject[]> => (await store.list()).objects.filter(({ kind }) => kind === 'sheet');

/** Three sheets with a variation, its draft, and a Save of that into all three and into General. */
const readyToSave = async (): Promise<SavePlan> => {
  const [variation] = await store.change([{ do: 'add', ...mine(stance(10)) }]);
  for (const day of DAYS) await store.change([{ do: 'add', ...mine(await daySheet(day, ['pose: savasana', `${STANCE}, note: Slowly`])) }]);
  const [draft] = await store.change([{ do: 'keep-draft', was: undefined, draft: await draftOf({ text: variation.text }, 40, { isMine: true }) }]);
  const list = await saveList(await ofDraft(draft, variation), [generalSheet(INITIAL_SETTINGS), ...await sheets()]);
  const plan = await planSave(list, new Set(list.sheets.flatMap(({ rows }) => rows.map(({ key }) => key))));
  expect(plan.changes.map((change) => change.do)).toEqual(['replace', 'add', 'replace', 'replace', 'replace', 'end-draft']);
  return plan;
};

describe('a Save into four sheets', () => {
  it('writes all of them and ends the draft in one step, and Undo brings back every byte', async () => {
    const plan = await readyToSave();
    const before = await everythingIn(page);
    const stored = await store.change(plan.changes);
    expect((await sheets()).map(({ id, text }) => [id, text.includes('shinL: 40')])).toEqual([['general', true], ['sunday', true], ['thursday', true], ['tuesday', true]]);
    expect((await store.drafts()).drafts).toEqual([]);
    await store.change(undoSave(plan, stored));
    expect(await everythingIn(page)).toEqual(before);
  });

  it('writes nothing when another tab has changed the third one', async () => {
    const plan = await readyToSave();
    const third = plan.changes.filter((change) => 'text' in change && change.text.includes('kind: sheet'))[2];
    if (third === undefined || !('was' in third) || third.was === undefined) throw new Error('no third sheet');
    const was = third.was as StoredObject;
    await (await openTab(context)).store.change([{ do: 'replace', was, ...mine(was.text.replace('Slowly', 'Fast')) }]);
    const before = await everythingIn(page);
    expect(await faultOf(store.change(plan.changes))).toMatchObject({ code: 'changed-elsewhere', object: { kind: 'sheet', id: was.id } });
    expect(await everythingIn(page)).toEqual(before);
  });

  it('writes nothing when the browser fails at the third one', async () => {
    const plan = await readyToSave();
    const before = await everythingIn(page);
    // The browser itself throws at the third sheet that is written, in the middle of the transaction.
    await page.evaluate(() => {
      const put = Object.getOwnPropertyDescriptor(IDBObjectStore.prototype, 'put')?.value as IDBObjectStore['put'];
      let count = 0;
      IDBObjectStore.prototype.put = function failing(this: IDBObjectStore, value: unknown, key?: IDBValidKey): IDBRequest<IDBValidKey> {
        if ((value as { readonly kind?: string }).kind === 'sheet' && (count += 1) === 3) throw new DOMException('no room', 'QuotaExceededError');
        return key === undefined ? put.call(this, value) : put.call(this, value, key);
      };
    });
    expect(await faultOf(store.change(plan.changes))).toEqual({ code: 'storage-full' });
    expect(await everythingIn(page)).toEqual(before);
  });

  it('is done once, however often it is asked for', async () => {
    const plan = await readyToSave();
    await store.change(plan.changes);
    const after = await everythingIn(page);
    expect(await faultOf(store.change(plan.changes))).toMatchObject({ code: 'changed-elsewhere' });
    expect(await everythingIn(page)).toEqual(after);
  });

  it('is not taken back in part when one of the sheets was changed since', async () => {
    const plan = await readyToSave();
    const stored = await store.change(plan.changes);
    const sunday = await store.read('sheet', 'sunday') as StoredObject;
    await store.change([{ do: 'replace', was: sunday, ...mine(sunday.text.replace('Slowly', 'Fast')) }]);
    const before = await everythingIn(page);
    expect(await faultOf(store.change(undoSave(plan, stored)))).toMatchObject({ code: 'changed-elsewhere', object: { id: 'sunday' } });
    expect(await everythingIn(page)).toEqual(before);
  });
});

it('General cannot be deleted', async () => {
  const [general] = await store.change([{ do: 'add', ...mine(generalSheet(INITIAL_SETTINGS).text) }]);
  await expect(store.change([{ do: 'remove', was: general }])).rejects.toThrow('General is always there');
  expect(await sheets()).toHaveLength(1);
});
