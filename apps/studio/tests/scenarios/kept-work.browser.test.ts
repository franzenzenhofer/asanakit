import { scenario } from './scenario.js';
import type { Teacher } from './teacher.js';

const nameNewSheet = async (teacher: Teacher, name: string): Promise<void> => {
  await teacher.goTo('Home');
  await teacher.press('New sheet');
  await teacher.write('Name of this sheet', name);
  await teacher.page.keyboard.press('Enter');
  await teacher.sees(name);
};

/** What is not in view on Home has its way all the same: what was deleted, Import, the backup, asanas and collections. */
scenario('k', 'a teacher clears up, and finds everything again', async (arrive) => {
  const teacher = await arrive();
  const { page } = teacher;
  await teacher.open();
  await nameNewSheet(teacher, 'Monday');
  await nameNewSheet(teacher, 'Friday');

  await teacher.goTo('Home');
  await teacher.press('Select');
  await teacher.tap(page.locator('.check-row', { hasText: 'Monday' }));
  await teacher.sees('1 chosen');
  await teacher.picture('01-select');
  await teacher.press('Delete');
  await teacher.reads('Monday deleted');
  await teacher.picture('02-deleted');

  await teacher.press('Settings', 'link');
  await teacher.sees('Settings');
  await (await teacher.find('button', 'Back up now')).waitFor();
  await teacher.picture('03-settings');
  await teacher.press('Recently deleted', 'link');
  await teacher.press('Restore Monday');
  await teacher.reads('Monday restored');
  await teacher.goTo('Home');
  await (await teacher.find('link', 'Monday')).waitFor();

  await teacher.press('Settings', 'link');
  await teacher.press('Import', 'link');
  await teacher.sees('Import');
});
