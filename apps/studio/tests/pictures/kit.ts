/** The page with every building block, in the build of the tests. */
import type { Locator, Page } from 'playwright';
import { secureStudio } from '../browser/studio.js';

export const openKit = async (page: Page): Promise<void> => {
  await page.goto(`${secureStudio()}/kit/`);
  await page.getByRole('heading', { level: 1, name: 'Building blocks' }).waitFor();
};

export interface Block {
  readonly name: string;
  readonly place: Locator;
  /** A figure changes with every release of the drawing, a block does not. */
  readonly hasFigure: boolean;
}

/** One section of the page is one block, and its first heading is its name. */
export const blocksOn = async (page: Page): Promise<readonly Block[]> =>
  Promise.all((await page.locator('main > section').all()).map(async (place) => ({
    name: await place.locator('h2').first().innerText(),
    place,
    hasFigure: await place.locator('.figure').count() > 0,
  })));
