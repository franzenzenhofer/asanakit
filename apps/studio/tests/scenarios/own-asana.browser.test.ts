import { expect } from 'vitest';
import { scenario } from './scenario.js';
import type { Teacher } from './teacher.js';

const WARRIOR = 'Warrior II';
const MINE = 'Warrior II, variation';
const FIRST_CHANGE = /^Your first change makes your own copy/;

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

/** The heart of the Studio: a figure is seen, pulled and kept, and nothing is asked on the way. */
scenario('d', 'an asana of the Library is made their own with one pull', async (arrive) => {
  const teacher = await arrive();
  await teacher.open();
  await teacher.goTo('Asanas');
  const original = await openWarrior(teacher);
  await teacher.press('Edit');
  await teacher.sees(MINE);
  await teacher.reads(FIRST_CHANGE);
  await teacher.picture('01-editor');
  await teacher.pullDot('handL', { x: -20, y: -60 });
  await expect.poll(async () => (await teacher.find('button', 'Undo')).getAttribute('aria-disabled')).not.toBe('true');
  expect(await teacher.page.getByText(FIRST_CHANGE).count()).toBe(0);
  await teacher.picture('02-pulled');
  await teacher.press('Done');
  await teacher.page.getByRole('button', { name: 'Save', exact: true }).waitFor();
  await teacher.sees(MINE);
  expect(await figure(teacher)).not.toBe(original);
  expect(teacher.taps, 'Asanas, open, Edit, pull, Done').toBe(5);
  await teacher.picture('03-mine');

  await teacher.goTo('Home');
  await teacher.press('Your asanas', 'link');
  await teacher.page.getByRole('link', { name: MINE }).waitFor();
  expect(await teacher.page.locator('.object-rows > li').count()).toBe(1);
  await teacher.goTo('Asanas');
  await teacher.sees('Asanas');
  expect(await openWarrior(teacher)).toBe(original);
});
