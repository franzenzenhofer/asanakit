/** Ways that somebody without a mouse goes often: past a long list, through the tabs of the editor, and through the buttons of Move. */
import { expect, it } from 'vitest';
import { keyboard } from '../../../tests/browser/access/keyboard.js';
import { openFlow } from '../../../tests/browser/access/fixtures.js';
import { add, button, field, LAPTOP, open, openForEachTest, page, store, title } from '../../../tests/browser/builder-tab.js';
import { poseText } from '../../../tests/store-documents.js';

openForEachTest();

it('the steps of the builder and the asanas to add are one link apart on a laptop', async () => {
  await page.setViewportSize(LAPTOP);
  await openFlow('/edit');
  await button('Add Mountain Pose').waitFor();
  const keys = keyboard(page);
  await page.getByRole('combobox', { name: 'Add to' }).focus();
  await keys.tabTo('button', 'Go to the steps', 'back');
  await keys.press('Enter');
  await keys.isOn('group', 'Sections');
  await keys.press('Tab');
  await keys.isOn('button', /^Standing/);
  await keys.tabTo('button', 'Go to the Library', 'back');
  await keys.press('Enter');
  await keys.isOn('heading', 'Library');
  await keys.press('Tab');
  await keys.isOn('combobox', 'Add to');
});

it('whoever has ticked a whole sheet to insert is one link away from where it goes', async () => {
  await openFlow('/edit/insert');
  const keys = keyboard(page);
  await keys.isOn('heading', 'Insert from a sheet');
  await keys.tabTo('button', 'Ashtanga Primary Series');
  await keys.press('Enter');
  await field('The whole sheet').waitFor();
  await keys.tabTo('checkbox', 'The whole sheet');
  await keys.press('Space');
  await keys.press('Tab');
  await keys.isOn('button', 'Go to Insert');
  await keys.press('Enter');
  await keys.press('Tab');
  await keys.isOn('combobox', 'Where it goes');
  await keys.press('Tab');
  await keys.isOn('button', 'Insert');
});

it('the arrow keys go through the tabs of the editor, and a knee bends and comes back', async () => {
  const { text } = await add(poseText('own', 'Own'));
  await open('#/asana/own/edit');
  await title('Own').waitFor();
  const keys = keyboard(page);
  await keys.tabTo('tab', 'Move');
  for (const name of ['Choose', 'Details', 'Precise']) {
    await keys.press('ArrowRight');
    await keys.isOn('tab', name);
  }
  for (let press = 0; press < 3; press += 1) await keys.press('ArrowLeft');
  await keys.isOn('tab', 'Move');
  await keys.tabTo('combobox', 'Part of the body');
  await page.keyboard.type('Left knee');
  await keys.tabTo('button', 'Bend', 'back');
  await keys.press('Enter');
  await page.getByText('Left knee, bent more, 15 degrees.').waitFor();
  await keys.isOn('button', 'Bend');
  await expect.poll(async () => (await store.read('pose', 'own'))?.text).not.toBe(text);
  await keys.tabTo('button', 'Undo', 'back');
  await keys.press('Enter');
  await expect.poll(async () => (await store.read('pose', 'own'))?.text).toBe(text);
  await keys.isOn('button', 'Undo');
});
