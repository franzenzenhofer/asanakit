import { expect, it } from 'vitest';
import { add, button, field, open, openForEachTest, page, said, store, title } from '../../../tests/browser/builder-tab.js';
import { poseText } from '../../../tests/store-documents.js';
import type { Origin } from '../../store/record.js';

openForEachTest();

/** A draft of it, with a name of its own, and then it is deleted. */
const leaveAlone = async (origin: Origin): Promise<void> => {
  const was = await add(poseText('low', 'Low'), origin);
  await open('#/asana/low/edit');
  await field('Name').fill('Lower');
  await expect.poll(async () => (await store.drafts()).drafts.map(({ name }) => name)).toEqual(['Lower']);
  await store.change([{ do: 'remove', was }]);
};

const saveFromHome = async (): Promise<void> => {
  await open('#/home');
  await page.getByRole('link', { name: 'Lower', exact: true }).click();
  await page.locator('.editor-head').getByText('Not finished', { exact: true }).waitFor();
  await button('Save').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Save', exact: true }).click();
  await said('Saved to General.');
  await title('Lower').waitFor();
};

const ownAsanas = async (): Promise<readonly (readonly string[])[]> =>
  (await store.list()).objects.filter(({ kind }) => kind === 'pose').map(({ id, name, origin }) => [id, name, origin]);

it('the draft of an own asana that was deleted is saved as that asana, and the deleted one can still be brought back', async () => {
  await leaveAlone('made-here');
  await saveFromHome();
  expect(await ownAsanas()).toEqual([['low', 'Lower', 'made-here']]);
  const [deleted, ...others] = await store.deleted();
  expect(others).toEqual([]);
  expect(deleted?.object).toMatchObject({ id: 'low', name: 'Low' });
  await store.restore([deleted?.number ?? 0], 'exchange');
  expect(await ownAsanas()).toEqual([['low', 'Low', 'made-here']]);
  expect((await store.deleted()).map(({ object }) => object)).toMatchObject([{ id: 'low', name: 'Lower' }]);
});

it('the draft of a received asana that was deleted is saved as a variation with an id of its own', async () => {
  await leaveAlone('received');
  await saveFromHome();
  const [saved, ...others] = await ownAsanas();
  expect(others).toEqual([]);
  expect(saved?.slice(1)).toEqual(['Lower', 'made-here']);
  expect(saved?.[0]).not.toBe('low');
  expect((await store.deleted()).map(({ object }) => object)).toMatchObject([{ id: 'low', name: 'Low', origin: 'received' }]);
});
