import { expect } from 'vitest';
import { scenario } from './scenario.js';
import type { Teacher } from './teacher.js';

const nameNewSheet = async (teacher: Teacher, name: string): Promise<void> => {
  await teacher.goTo('Home');
  await teacher.press('New sheet');
  await teacher.write('Name of this sheet', name);
  await teacher.page.keyboard.press('Enter');
  await teacher.sees(name);
};

const addSection = async (teacher: Teacher, name: string): Promise<void> => {
  await teacher.press('New section');
  await teacher.write('Name of this section', name);
  await teacher.page.keyboard.press('Enter');
};

/** Scenario B of the concept. */
scenario('b', 'a sheet goes to a colleague, who takes a part of it', async (arrive) => {
  const sender = await arrive();
  await sender.open();
  await nameNewSheet(sender, 'Tuesday beginners');
  await sender.picture('01-new-sheet');
  await sender.addAsanas('Mountain Pose', 'Tree Pose');
  await addSection(sender, 'Hips');
  await sender.addAsanas('Bound Angle Pose', 'Warrior II');
  await sender.openStep(/Bound Angle Pose/);
  const sent = sender.page.getByRole('spinbutton', { name: 'Hold' });
  for (const breaths of ['2', '3', '4', '5']) {
    await sender.press('More, Hold');
    await expect.poll(() => sent.inputValue()).toBe(breaths);
  }
  await sender.reads(/5 breaths/);
  await sender.picture('02-tuesday');
  await sender.press('Share');
  await sender.reads('What is included');
  await sender.picture('03-share');
  await sender.press('Copy link');
  const link = await sender.copied();
  const file = await sender.save('Download file');
  expect(file.name).toMatch(/\.sheet\.yaml$/);

  const colleague = await arrive();
  await colleague.open();
  await nameNewSheet(colleague, 'Thursday');
  await colleague.addAsanas('Easy Pose');

  await colleague.open(link);
  expect(await colleague.figuresOf('Tuesday beginners')).toContain('Bound Angle Pose');
  await colleague.picture('04-received');
  await colleague.press('Edit');
  await colleague.page.getByRole('group', { name: 'Sections' }).waitFor();
  await colleague.picture('05-opened');

  await colleague.openStep(/Warrior II/);
  await colleague.press('More, Hold');
  await colleague.page.getByRole('link', { name: 'View original' }).waitFor();

  await colleague.goTo('Home');
  await colleague.picture('06-home');
  await colleague.press('Thursday', 'link');
  await colleague.sees('Thursday');
  await colleague.press('Edit');
  await colleague.press('Insert from a sheet');
  await colleague.picture('07-which-sheet');
  await colleague.press('Tuesday beginners');
  await (await colleague.find('checkbox', 'Hips')).waitFor();
  await colleague.tap(colleague.page.getByRole('dialog').getByText('Hips', { exact: true }));
  await colleague.picture('08-which-part');
  await colleague.press('Insert');
  await colleague.reads(/'Hips' is now in this sheet, from 'Tuesday beginners'/);
  await colleague.reads('From Tuesday beginners');
  await colleague.picture('09-inserted');

  await colleague.openStep(/Bound Angle Pose/);
  const hold = colleague.page.getByRole('spinbutton', { name: 'Hold' });
  const before = Number(await hold.inputValue());
  await colleague.press('Less, Hold');
  await colleague.press('Less, Hold');
  await expect.poll(async () => Number(await hold.inputValue())).toBe(before - 2);
  await colleague.picture('10-fewer-breaths');

  // Somebody else gets the same sheet as a file.
  const third = await arrive();
  await third.open();
  await third.goTo('Home');
  await third.picture('11-no-work-yet');
  await third.press('Settings', 'link');
  await third.press('Import', 'link');
  await third.picture('12-import');
  const [chooser] = await Promise.all([third.page.waitForEvent('filechooser'), third.press('Choose a file')]);
  await chooser.setFiles(file.path);
  await third.sees('Tuesday beginners');
  await third.picture('13-from-file');
  await third.press('Keep');
  await third.goTo('Home');
  await third.reads('Tuesday beginners');
});
