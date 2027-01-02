import { expect } from 'vitest';
import { scenario } from './scenario.js';
import type { Teacher } from './teacher.js';

const WARRIOR = 'Warrior II';
const MINE = 'Warrior II, arm up';
const SHEET = 'Tuesday class';

/** The figure on the page of an asana. */
const figure = async (teacher: Teacher): Promise<string> => {
  const drawing = teacher.page.locator('.asana-stage .figure-drawing > svg').first();
  await drawing.waitFor();
  return drawing.innerHTML();
};

const openWarrior = async (teacher: Teacher): Promise<string> => {
  await teacher.press(/^Warrior II Vīrabhadrāsana B/, 'link');
  await teacher.sees(WARRIOR);
  return figure(teacher);
};

/** The heart of the Studio: a figure is seen, pulled, named and saved into a new sheet, and the original stays. */
scenario('d', 'an asana of the Library is made their own and saved to a new sheet', async (arrive) => {
  const teacher = await arrive();
  await teacher.open();
  await teacher.goTo('Asanas');
  const original = await openWarrior(teacher);
  await teacher.press('Edit');
  await teacher.sees(`Edit ${WARRIOR}`);
  await teacher.picture('01-editor');
  await teacher.pullDot('handL', { x: -20, y: -60 });
  await teacher.reads('Draft, not saved yet');
  await teacher.picture('02-pulled');
  await teacher.tap(teacher.page.getByLabel('Name', { exact: true }));
  await teacher.write('Name', MINE);
  await teacher.press('Save');
  await teacher.page.getByRole('dialog').getByRole('checkbox', { name: 'General' }).waitFor();
  await teacher.picture('03-save-to');
  await teacher.write('Name of the new sheet', SHEET);
  await teacher.press('Save');
  await teacher.reads(`Saved to ${SHEET}.`);
  await teacher.sees(MINE);
  expect(await figure(teacher)).not.toBe(original);
  expect(teacher.taps, 'Asanas, open, Edit, pull, name, Save, Save').toBe(7);
  await teacher.picture('04-saved');

  await teacher.goTo('Home');
  await teacher.page.locator('.continue').getByRole('link', { name: SHEET, exact: true }).waitFor();
  await teacher.goTo('Asanas');
  await teacher.sees('Asanas');
  expect(await openWarrior(teacher)).toBe(original);
});
