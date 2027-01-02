import { extractText, getDocumentProxy } from 'unpdf';
import { expect } from 'vitest';
import { scenario } from './scenario.js';

const FLOW = 'Hatha Beginner Flow';

/** Scenario A of the concept. */
scenario('a', 'a ready sheet becomes the one for Tuesday, and fits on one page', async (arrive) => {
  const teacher = await arrive();
  const { page } = teacher;

  // A sheet of their own with Triangle in it, which must stay as it is.
  await teacher.open();
  await teacher.goTo('Asanas');
  await teacher.sees('Asanas');
  await teacher.picture('01-asanas');
  await teacher.search('triangle');
  await teacher.press(/Extended Triangle/, 'link');
  await teacher.sees('Extended Triangle');
  await teacher.press('Save');
  await teacher.reads('Saved to General');
  await (await teacher.find('button', /^Saved/)).waitFor();

  await teacher.goTo('Home');
  await teacher.picture('02-home');
  await teacher.press(new RegExp(FLOW), 'link');
  const original = await teacher.figuresOf(FLOW);
  await teacher.picture('03-ready-sheet');

  await teacher.press('Edit');
  await teacher.page.getByRole('group', { name: 'Sections' }).waitFor();
  await teacher.picture('04-opened');

  await teacher.openStep(/Downward-Facing Dog/);
  await teacher.picture('05-step');
  await teacher.press('Swap');
  await teacher.picture('06-swap');
  await teacher.search('child');
  await teacher.press('Swap for Child\'s Pose');
  await teacher.reads(/Child's Pose is in the place of Downward-Facing Dog/);
  await teacher.picture('07-swapped');

  await teacher.openStep(/Extended Triangle/);
  await teacher.press('Edit this asana');
  await teacher.reads(/^In '.*', step/);
  await teacher.picture('08-triangle');
  await teacher.press('Choose', 'tab');
  await teacher.press(/Block/);
  await expect.poll(async () => (await teacher.find('button', /Block/)).getAttribute('aria-pressed')).toBe('true');
  await teacher.picture('09-hand-on-block');
  await teacher.press('Save');
  await page.getByRole('dialog').getByRole('checkbox', { checked: true }).waitFor();
  await teacher.picture('10-save-to-this-step');
  await teacher.press('Save');
  await teacher.reads(/^Saved to /);
  await teacher.press('Back');
  await page.getByRole('button', { name: 'Edit this asana' }).waitFor();

  await teacher.press('Preview');
  await teacher.sees('Print preview');
  await teacher.pick('Fit to', 'One page');
  // With all its words this sheet needs two. The Studio says so, and what to do.
  await teacher.reads(/take something off the pages/);
  await teacher.picture('11-too-long');
  await teacher.tap(page.getByText('Sanskrit', { exact: true }));
  await expect.poll(() => page.locator('.paper').count()).toBe(1);
  await teacher.picture('12-one-page');
  await teacher.press('Print');
  expect(await teacher.printed()).toBe(1);
  const pdf = await getDocumentProxy(new Uint8Array((await teacher.save('PDF')).bytes));
  expect(pdf.numPages).toBe(1);
  const { width, height } = (await pdf.getPage(1)).getViewport({ scale: 25.4 / 72 });
  expect([Math.round(width), Math.round(height)]).toEqual([210, 297]);
  const { text } = await extractText(pdf, { mergePages: true });
  expect(text).not.toContain('Downward');
  expect(text).toContain('Triangle');

  await teacher.open();
  await teacher.goTo('Home');
  await teacher.picture('13-home');
  await teacher.press('General', 'link');
  expect(await teacher.figuresOf('General')).toContain('Extended Triangle');
  await teacher.picture('14-other-sheet');
  await teacher.goTo('Home');
  await teacher.tap(teacher.page.locator('.object-card').getByRole('link', { name: FLOW, exact: true }));
  expect(await teacher.figuresOf(FLOW)).toBe(original);
});
