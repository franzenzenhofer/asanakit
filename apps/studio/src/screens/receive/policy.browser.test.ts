/** Markup of a stranger that gets into the page after all cannot run as a script. */
import type { Browser, BrowserContextOptions } from 'playwright';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { launch } from '../../../tests/browser/chromium.js';
import { secureStudio } from '../../../tests/browser/studio.js';

let browser: Browser;
beforeAll(async () => { browser = await launch(); });
afterAll(() => browser.close());

/** As if the engine had not escaped it: into the element that takes the picture of an asana as markup. Gives back what ran. */
const plant = async (options: BrowserContextOptions): Promise<readonly string[]> => {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  await page.goto(`${secureStudio()}/#/asana/vrksasana`);
  const drawing = page.locator('.figure-drawing').first();
  await drawing.locator('svg').waitFor();
  const ran = await drawing.evaluate(async (place) => {
    const ways: string[] = [];
    Object.assign(window, { ranBy: (way: string) => ways.push(way) });
    place.innerHTML = '<img src="/nothing.png" onerror="ranBy(\'img\')"><iframe srcdoc="<script>parent.ranBy(\'frame\')</script>"></iframe>';
    const script = document.createElement('script');
    script.textContent = "ranBy('script')";
    place.append(script);
    await new Promise((resolve) => setTimeout(resolve, 1000));
    return ways;
  });
  await context.close();
  return [...ran].sort();
};

it('a script in the markup of a picture does not run', async () => {
  expect(await plant({})).toEqual([]);
});

it('without the policy every one of them runs', async () => {
  expect(await plant({ bypassCSP: true })).toEqual(['frame', 'img', 'script']);
});
