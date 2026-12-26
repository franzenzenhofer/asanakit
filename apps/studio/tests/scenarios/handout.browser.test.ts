import { extractText, getDocumentProxy, getResolvedPDFJS } from 'unpdf';
import { expect } from 'vitest';
import { scenario } from './scenario.js';
import type { Teacher } from './teacher.js';

const WARRIOR = 'Warrior II';

const openWarrior = async (teacher: Teacher): Promise<void> => {
  await teacher.goTo('Library');
  await teacher.search(WARRIOR);
  await teacher.press(/Warrior II\b/, 'link');
  await teacher.sees(WARRIOR);
};

/** Pulls the front foot by so many pixels, towards the back foot or away from it. */
const makeStance = async (teacher: Teacher, name: string, by: number): Promise<void> => {
  await openWarrior(teacher);
  await teacher.press('Make my own');
  await teacher.press('Move', 'tab');
  await teacher.pullDot('Right foot', { x: by, y: 0 });
  await expect.poll(async () => (await teacher.find('button', 'Undo')).getAttribute('aria-disabled')).not.toBe('true');
  await teacher.picture(`pull-${name.replace(' ', '-')}`);
  await teacher.press('Details', 'tab');
  await teacher.write('Name of this asana', name);
  await teacher.picture(`name-${name.replace(' ', '-')}`);
  await teacher.press('Done');
  // The handout shows Warrior II, so the Studio asks whether this one takes its place there. It does not.
  await teacher.reads(/The original stays as it is\. Swap/);
  await teacher.picture(`asked-${name.replace(' ', '-')}`);
  await teacher.press('Leave as is');
  await teacher.page.getByRole('button', { name: 'Add to sheet' }).waitFor();
  await teacher.sees(name);
};

const HANDOUT = 'Three stances';

const addView = async (teacher: Teacher, angle: string, sheet: string): Promise<void> => {
  await teacher.pick('Seen from', angle);
  await teacher.press('Add to sheet');
  await teacher.press(sheet);
  await teacher.reads(new RegExp(` is in '${sheet}'`));
};

const addTwoViews = async (teacher: Teacher): Promise<void> => {
  await addView(teacher, 'Front', HANDOUT);
  await addView(teacher, 'Top', HANDOUT);
};

/** Scenario C of the concept. */
scenario('c', 'one asana in three stances becomes a handout', async (arrive) => {
  const teacher = await arrive();
  await teacher.open();
  await openWarrior(teacher);
  await teacher.picture('01-warrior');
  await teacher.press('Add to sheet');
  await teacher.picture('02-add-to-sheet');
  await teacher.press('Close');
  await addView(teacher, 'Front', 'New sheet');
  await teacher.picture('03-added');
  await teacher.press('Open');
  await teacher.press('Rename');
  await teacher.write('Name of this sheet', HANDOUT);
  await teacher.page.keyboard.press('Enter');
  await teacher.sees(HANDOUT);
  await openWarrior(teacher);
  await addView(teacher, 'Top', HANDOUT);
  await makeStance(teacher, 'short stance', 25);
  await teacher.picture('04-short-stance');
  await addTwoViews(teacher);
  await makeStance(teacher, 'long stance', -20);
  await addTwoViews(teacher);
  await teacher.press('Open');
  await teacher.sees(HANDOUT);
  await teacher.picture('05-sheet');
  await teacher.press('Preview');
  await teacher.sees('Print preview');
  await teacher.pick('Fit to', 'One page');
  await expect.poll(() => teacher.page.locator('.paper').count()).toBe(1);
  await teacher.picture('06-page');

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
