import type { Browser } from 'playwright';
import { afterAll, afterEach, beforeAll, describe, it } from 'vitest';
import { launch } from '../browser/chromium.js';
import { DEVICES, Teacher } from './teacher.js';

/** Goes the same way on a phone and on a laptop. `arrive` gives a teacher with a new device, as often as the way needs one. */
export const scenario = (letter: string, name: string, way: (arrive: () => Promise<Teacher>) => Promise<void>): void => {
  let browser: Browser;
  let teachers: Teacher[] = [];
  beforeAll(async () => { browser = await launch(); });
  afterEach(async () => {
    await Promise.all(teachers.map((teacher) => teacher.leave()));
    teachers = [];
  });
  afterAll(() => browser.close());
  describe(name, () => {
    it.each(DEVICES)('on a %s', async (device) => {
      await way(async () => {
        const teacher = await Teacher.with(browser, device, letter);
        teachers.push(teacher);
        return teacher;
      });
    }, 120_000);
  });
};
