import { expect } from 'vitest';
import { scenario } from './scenario.js';

const SERIES = 'Ashtanga Primary Series, seated part';
const COPY = `Your copy of ${SERIES}`;
const NAME = 'Ashtanga for Anna';
const HARD = /\d.* Reclining Tortoise Pose/;

/** A series of the Library is made easier at one step, and the teacher finds their copy again. */
scenario('e', 'a series becomes one of their own with an easier asana in it', async (arrive) => {
  const teacher = await arrive();
  const { page } = teacher;
  const openSeries = async (): Promise<string> => {
    await teacher.goTo('Home');
    await teacher.tap(page.locator('.series-list .card').getByRole('link', { name: SERIES, exact: true }));
    return teacher.figuresOf(SERIES);
  };
  await teacher.open();
  const original = await openSeries();

  await teacher.press('Edit');
  await teacher.sees(SERIES);
  await teacher.reads('A series of the Library. It stays as it is.');
  await teacher.picture('01-series');
  await teacher.openStep(HARD);
  await teacher.press('Swap');
  await teacher.search('tortoise');
  await teacher.press('Swap for Tortoise Pose');
  await teacher.sees(COPY);
  await teacher.reads('Your sheet');
  await teacher.picture('02-your-copy');

  await teacher.press('Rename');
  await teacher.write('Name of this sheet', NAME);
  await page.keyboard.press('Enter');
  await teacher.sees(NAME);
  await teacher.press('Back');
  await teacher.sees(NAME);

  // The series is as it was, and Edit knows the copy, whatever it is called.
  expect(await openSeries()).toBe(original);
  await teacher.press('Edit');
  await teacher.reads(`You have a copy of this series already, '${NAME}'.`);
  await teacher.picture('03-edit-asks');
  await teacher.press('Open your copy');
  await teacher.sees(NAME);
  await teacher.press('Back');
  await teacher.sees(SERIES);

  await teacher.press('Edit');
  await teacher.press('Make another copy');
  await teacher.sees(SERIES);
  await teacher.press('New section');
  await teacher.sees(COPY);
});
