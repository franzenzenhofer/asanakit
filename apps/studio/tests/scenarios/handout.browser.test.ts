import { extractText, getDocumentProxy, getResolvedPDFJS } from 'unpdf';
import { expect } from 'vitest';
import { scenario } from './scenario.js';
import type { Teacher } from './teacher.js';

const WARRIOR = 'Warrior II';

const openWarrior = async (teacher: Teacher): Promise<void> => {
  await teacher.goTo('Asanas');
  await teacher.search(WARRIOR);
  await teacher.press(/Warrior II\b/, 'link');
  await teacher.sees(WARRIOR);
};

/** Pulls the front foot by so many pixels, towards the back foot or away from it. */
const makeStance = async (teacher: Teacher, name: string, by: number): Promise<void> => {
  await openWarrior(teacher);
  await teacher.press('Edit');
  await teacher.pullDot('footR', { x: by, y: 0 });
  await expect.poll(async () => (await teacher.find('button', 'Undo')).getAttribute('aria-disabled')).not.toBe('true');
  await teacher.picture(`pull-${name.replace(' ', '-')}`);
  await teacher.press('Details', 'tab');
  await teacher.write('Name of this asana', name);
  await teacher.picture(`name-${name.replace(' ', '-')}`);
  await teacher.press('Done');
  await teacher.page.getByRole('button', { name: 'Save', exact: true }).waitFor();
  await teacher.sees(name);
  await teacher.picture(`done-${name.replace(' ', '-')}`);
};

const HANDOUT = 'Three stances';

/** The step again, seen from above. */
const addTopView = async (teacher: Teacher, name: string): Promise<void> => {
  await teacher.openStep(new RegExp(`${name}$`));
  await teacher.tap(teacher.page.locator('.step-details summary'));
  await teacher.press('Duplicate');
  await teacher.reads(`There is a second '${name}' right after the first.`);
  await teacher.choose('Seen from', 'Top');
};

/** Scenario C of the concept. */
scenario('c', 'one asana in three stances becomes a handout', async (arrive) => {
  const teacher = await arrive();
  await teacher.open();
  await teacher.goTo('Asanas');
  await openWarrior(teacher);
  await teacher.picture('01-warrior');
  await makeStance(teacher, 'short stance', 25);
  await teacher.picture('02-short-stance');
  await makeStance(teacher, 'long stance', -20);
  await teacher.goTo('Home');
  await teacher.press('New sheet');
  await teacher.write('Name of this sheet', HANDOUT);
  await teacher.page.keyboard.press('Enter');
  await teacher.sees(HANDOUT);
  await teacher.addAsanas(WARRIOR, 'short stance', 'long stance');
  for (const name of [WARRIOR, 'short stance', 'long stance']) await addTopView(teacher, name);
  await teacher.picture('03-sheet');
  await teacher.press('Preview');
  await teacher.sees('Print preview');
  await teacher.pick('Fit to', 'One page');
  await expect.poll(() => teacher.page.locator('.paper').count()).toBe(1);
  await teacher.picture('04-page');

  const file = await teacher.save('PDF');
  expect(file.name).toBe('Three stances.pdf');
  const pdf = await getDocumentProxy(new Uint8Array(file.bytes));
  expect(pdf.numPages).toBe(1);
  const { text } = await extractText(pdf, { mergePages: true });
  for (const name of [WARRIOR, 'short stance', 'long stance']) expect(text.split(name).length - 1, name).toBeGreaterThanOrEqual(2);
  // Drawn with lines, so it stays sharp at any size: there is no picture made of pixels in it.
  const { OPS } = await getResolvedPDFJS();
  const { fnArray } = await (await pdf.getPage(1)).getOperatorList();
  expect(fnArray).not.toContain(OPS.paintImageXObject);
  expect(fnArray.filter((drawn) => drawn === OPS.constructPath).length).toBeGreaterThan(50);
});
