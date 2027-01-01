import type { Locator } from 'playwright';
import { describe, expect, it } from 'vitest';
import { add, button, field, LAPTOP, open, openDetails, openForEachTest, page, PHONE, store, title } from '../../../tests/browser/builder-tab.js';
import { libraryHash, poseText } from '../../../tests/store-documents.js';
import type { StoredObject } from '../../store/record.js';

openForEachTest();

const TREE = '{ id: mine, name: My tree, figure: { joints: { shinL: 10 } } }';

const addSheet = (id: string, name: string, { pose = 'mine', entry = TREE }: { readonly pose?: string; readonly entry?: string } = {}): Promise<StoredObject> =>
  add(`asanakit: 4\nkind: sheet\nid: ${id}\nname: ${name}\nsections:\n  - name: One\n    steps:\n      - { pose: ${pose}, count: 5, note: Look up }\nposes:\n  - ${entry}\n`);

/** My tree, and three sheets that show it. */
const addThree = async (): Promise<readonly StoredObject[]> => {
  await add(poseText('mine', 'My tree'));
  return [await addSheet('monday', 'Monday'), await addSheet('tuesday', 'Tuesday beginners'), await addSheet('friday', 'Friday')];
};

const SHEETS = ['monday', 'tuesday', 'friday'];
const sheets = (ids = SHEETS): Promise<(StoredObject | undefined)[]> => Promise.all(ids.map((id) => store.read('sheet', id)));
const hashes = async (ids = SHEETS): Promise<(string | undefined)[]> => (await sheets(ids)).map((sheet) => sheet?.hash);

const change = async (id: string, name: string): Promise<void> => {
  await open(`#/asana/${id}/edit`);
  await openDetails();
  await field('Name of this asana').fill(name);
  await page.keyboard.press('Enter');
  await title(name).waitFor();
};

const dialog = (): Locator => page.getByRole('dialog');
const press = (name: string): Promise<void> => dialog().getByRole('button', { name, exact: true }).click();
const choose = (name: string): Promise<void> => dialog().getByRole('radio', { name, exact: true }).check();
const says = (text: string): Promise<void> => dialog().getByText(text).waitFor();
const asanaIsShown = (id: string): Promise<unknown> => page.waitForFunction((wanted) => location.hash === `#/asana/${wanted}`, id);

describe('an asana of My work that three sheets show', () => {
  it('goes into all of them in one action, and one Undo brings all of them back', async () => {
    const before = await addThree();
    await change('mine', 'My low tree');
    await page.locator('.scope', { hasText: 'Used in 3 sheets. They keep the drawing they have until you update them.' }).waitFor();
    expect(await sheets()).toEqual(before);
    await button('Done').click();
    await says("'My low tree' has changed. Update the sheets too?");
    await choose('Update all');
    await press('Update 3 sheets');
    await says("'My low tree' is in 3 sheets now.");
    for (const sheet of await sheets()) expect(sheet?.text).toMatch(/pose: mine, count: 5, note: Look up[^]*name: My low tree/);
    await press('Undo');
    await says('The 3 sheets are as they were before.');
    const after = await sheets();
    expect(after.map((sheet) => [sheet?.text, sheet?.hash])).toEqual(before.map(({ text, hash }) => [text, hash]));
    await press('Done');
    await asanaIsShown('mine');
    expect((await store.read('pose', 'mine'))?.name).toBe('My low tree');
  });

  it('is in none of them after Leave, which is chosen from the start, and the sheets tell of it later', async () => {
    const before = await addThree();
    await change('mine', 'My low tree');
    await button('Done').click();
    expect(await dialog().getByRole('radio', { name: 'Leave them' }).isChecked()).toBe(true);
    await press('Leave as is');
    await asanaIsShown('mine');
    expect(await sheets()).toEqual(before);
    await open('#/sheet/monday');
    await page.getByText("'My tree' has a newer drawing.").waitFor();
  });

  it('is in none of them after Escape', async () => {
    const before = await addThree();
    await change('mine', 'My low tree');
    await button('Done').click();
    await dialog().waitFor();
    await page.keyboard.press('Escape');
    await asanaIsShown('mine');
    expect(await sheets()).toEqual(before);
  });

  it('goes into those that are chosen', async () => {
    const [monday, tuesday, friday] = await addThree();
    await change('mine', 'My low tree');
    await button('Done').click();
    await choose('Choose');
    expect(await dialog().getByRole('button', { name: 'Update 0 sheets' }).isDisabled()).toBe(true);
    await dialog().getByRole('checkbox', { name: 'Tuesday beginners' }).check();
    await press('Update 1 sheet');
    await says("'My low tree' is in 1 sheet now.");
    const [first, second, third] = await hashes();
    expect([first, third]).toEqual([monday?.hash, friday?.hash]);
    expect(second).not.toBe(tuesday?.hash);
  });

  it('goes into none of them when one was changed in another tab meanwhile, and that is said', async () => {
    const [monday, tuesday, friday] = await addThree();
    if (tuesday === undefined) throw new Error('no sheet');
    await change('mine', 'My low tree');
    await button('Done').click();
    await choose('Update all');
    await store.change([{ do: 'replace', was: tuesday, origin: 'made-here', text: tuesday.text.replace('Look up', 'Look down') }]);
    await press('Update 3 sheets');
    await dialog().getByRole('alert').getByText('Tuesday beginners').waitFor();
    const [first, , third] = await hashes();
    expect([first, third]).toEqual([monday?.hash, friday?.hash]);
  });

  it('is asked about again after Retry when the browser could not read the sheets', async () => {
    await addThree();
    await change('mine', 'My low tree');
    await page.locator('.scope', { hasText: 'Used in 3 sheets.' }).waitFor();
    // What a browser answers when its disk fails, once.
    await page.evaluate(() => {
      const working = Object.getOwnPropertyDescriptor(IDBObjectStore.prototype, 'getAll') ?? {};
      const fail = (): never => {
        Object.defineProperty(IDBObjectStore.prototype, 'getAll', working);
        throw new DOMException('Internal error.', 'UnknownError');
      };
      Object.defineProperty(IDBObjectStore.prototype, 'getAll', { ...working, value: fail });
    });
    await button('Done').click();
    await dialog().getByRole('heading', { name: 'Sheets with this asana' }).waitFor();
    await dialog().getByRole('alert').getByText('Internal error.').waitFor();
    await press('Retry');
    await says("'My low tree' has changed. Update the sheets too?");
    expect((await store.read('pose', 'mine'))?.name).toBe('My low tree');
  });

  it('is not asked about when nothing has changed', async () => {
    await addThree();
    await change('mine', 'My low tree');
    await button('Undo').click();
    await title('My tree').waitFor();
    await button('Done').click();
    await asanaIsShown('mine');
    expect(await dialog().count()).toBe(0);
  });
});

it('a copy of an asana of the Library can be swapped into the sheets that use the original', async () => {
  const entry = `{ id: vrksasana, hash: ${await libraryHash('vrksasana')} }`;
  await addSheet('monday', 'Monday', { pose: 'vrksasana', entry });
  await addSheet('friday', 'Friday', { pose: 'vrksasana', entry });
  const before = await hashes(['monday', 'friday']);
  await change('vrksasana', 'Low tree');
  await page.locator('.scope', { hasText: 'The original stays as it is, also in the 2 sheets that use it.' }).waitFor();
  await button('Done').click();
  await says("Swap 'Low tree' into the 2 sheets that use the original?");
  await choose('Swap it into all');
  await press('Swap it into 2 sheets');
  await says("'Low tree' is in 2 sheets now.");
  for (const sheet of await sheets(['monday', 'friday'])) {
    expect(sheet?.text).toMatch(/pose: tree-pose-variation-[a-z2-9]{5}, count: 5, note: Look up/);
    expect(sheet?.text).not.toMatch(/- id: vrksasana/);
  }
  await press('Undo');
  await says('The 2 sheets are as they were before.');
  expect(await hashes(['monday', 'friday'])).toEqual(before);
});

it('the copy that "Make my own" makes is offered to the sheets of its original once, and later to its own', async () => {
  await addSheet('monday', 'Monday', { pose: 'vrksasana', entry: `{ id: vrksasana, hash: ${await libraryHash('vrksasana')} }` });
  await open('#/asana/vrksasana');
  await button('Make my own').click();
  await openDetails();
  await field('Name of this asana').fill('Low tree');
  await button('Done').click();
  await says("Swap 'Low tree' into the sheet that uses the original?");
  await choose('Swap it into the sheet');
  await press('Swap it into 1 sheet');
  await says("'Low tree' is in 1 sheet now.");
  await press('Done');
  await button('Edit').click();
  await openDetails();
  await field('Name of this asana').fill('Lower tree');
  await button('Done').click();
  await choose('Update the sheet');
  await press('Update 1 sheet');
  await says("'Lower tree' is in 1 sheet now.");
  expect((await store.read('sheet', 'monday'))?.text).toContain('name: Lower tree');
});

it('the question fits on every screen', async () => {
  await addThree();
  let turn = 0;
  for (const size of [PHONE, { width: 320, height: 640 }, LAPTOP]) {
    await page.setViewportSize(size);
    await change('mine', `Tree ${turn += 1}`);
    await button('Done').click();
    await choose('Choose');
    const small = await dialog().locator(':is(button, .radio-row, .check-row)').evaluateAll((all) =>
      all.map((one) => ({ name: one.textContent, box: one.getBoundingClientRect() })).filter(({ box }) => box.height < 44 || box.width < 44).map(({ name }) => name));
    expect(small).toEqual([]);
    expect(await dialog().locator('.dialog-body').evaluate((body) => body.scrollWidth - body.clientWidth)).toBe(0);
    await page.keyboard.press('Escape');
    await asanaIsShown('mine');
  }
});
