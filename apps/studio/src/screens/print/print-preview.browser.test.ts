import type { Browser, BrowserContext, Locator, Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { launch } from '../../../tests/browser/chromium.js';
import { openTab } from '../../../tests/browser/store-tab.js';
import { secureStudio } from '../../../tests/browser/studio.js';
import { libraryHash, mine, writtenPrint } from '../../../tests/store-documents.js';
import type { ObjectStore } from '../../store/objects.js';
import type { StoredObject } from '../../store/record.js';

const PHONE = { width: 390, height: 844 };
const LAPTOP = { width: 1280, height: 800 };
const HATHA = '#/sheet/hatha-beginner/print';
const SALUTATION = '#/sheet/surya-namaskara-b/print';
const ASHTANGA = '#/sheet/ashtanga-primary/print';

let browser: Browser;
let context: BrowserContext;
let store: ObjectStore;
let page: Page;

beforeAll(async () => {
  browser = await launch();
});

afterAll(() => browser.close());

beforeEach(async () => {
  context = await browser.newContext({ viewport: LAPTOP });
  ({ store } = await openTab(context));
  page = await context.newPage();
  // No headless browser has a print dialog, so what is asked of it is counted.
  await page.addInitScript(() => {
    Object.assign(window, { printed: 0, print: () => { (window as unknown as { printed: number }).printed += 1; } });
  });
});

afterEach(() => context.close());

const open = async (address: string): Promise<void> => {
  await page.goto(`${secureStudio()}/${address}`);
  await page.locator('.paper').first().waitFor();
};

const button = (name: string): Locator => page.getByRole('button', { name, exact: true });

const radio = (name: string): Locator => page.getByRole('radio', { name, exact: true });

/** The words of a choice are what a finger meets. */
const fitTo = (name: string): Promise<void> => page.getByRole('radiogroup', { name: 'Fit to' }).getByText(name, { exact: true }).click();

const box = (name: string): Locator => page.getByRole('checkbox', { name, exact: true });

const select = (name: string): Locator => page.getByRole('combobox', { name, exact: true });

const pagesAre = (count: number): Promise<unknown> =>
  page.waitForFunction((wanted) => document.querySelectorAll('.paper').length === wanted, count);

const said = (text: string): Promise<void> => page.locator('.message', { hasText: text }).waitFor();

const printed = (): Promise<number> => page.evaluate(() => (window as unknown as { printed: number }).printed);

const add = async (text: string, origin: 'made-here' | 'received' = 'made-here'): Promise<StoredObject> => (await store.change([{ do: 'add', text, origin }]))[0];

/** A sheet with two steps, both of an asana of the library. */
const addOwn = async (origin: 'made-here' | 'received' = 'made-here'): Promise<StoredObject> =>
  add('asanakit: 4\nkind: sheet\nid: monday\nname: Monday\nsections:\n  - name: Practice\n    steps:\n      - pose: tadasana\n      - pose: tadasana\n'
    + `poses: [{ id: tadasana, hash: ${await libraryHash('tadasana')} }]\n`, origin);

const storedPrint = async (id = 'monday'): Promise<unknown> => writtenPrint((await store.read('sheet', id))?.text ?? '');

/** The pages of a PDF in millimetres. Chromium writes each page with its size as plain text. */
const printedSizes = async (): Promise<string[]> => {
  const pdf = (await page.pdf({ preferCSSPageSize: true })).toString('latin1');
  return [...pdf.matchAll(/\/MediaBox\s*\[0 0 ([\d.]+) ([\d.]+)\]/g)]
    .map(([, width, height]) => [width, height].map((points) => Math.round((Number(points) * 25.4) / 72)).join(' x '));
};

describe('the way to the pages', () => {
  it('is the command Print of a sheet, and Back leads to the sheet', async () => {
    await page.goto(`${secureStudio()}/#/sheet/hatha-beginner`);
    await button('Print').click();
    await page.getByRole('heading', { level: 1, name: 'Print preview' }).waitFor();
    await expect.poll(() => page.title()).toContain('Hatha Beginner Flow, print preview');
    await button('Back').click();
    await page.getByRole('heading', { level: 1, name: 'Hatha Beginner Flow' }).waitFor();
  });

  it('is not there for a sheet without steps, and its address says why', async () => {
    await add('asanakit: 4\nkind: sheet\nid: monday\nname: Monday\nsections: [{ name: Practice, steps: [] }]\n');
    await page.goto(`${secureStudio()}/#/sheet/monday`);
    await page.getByText('This sheet has no steps yet.').waitFor();
    expect(await button('Print').count()).toBe(0);
    await page.goto(`${secureStudio()}/#/sheet/monday/print`);
    await page.getByText('Nothing to print yet.').waitFor();
    expect(await button('Print').count()).toBe(0);
    await button('Add asanas').click();
    await page.getByRole('region', { name: 'Library' }).getByRole('button', { name: 'Add Mountain Pose', exact: true }).click();
    await page.locator('.builder-section .object-row').waitFor();
    await button('Preview').click();
    await page.locator('.paper').waitFor();
  });
});

it('a section without steps is on the paper of the preview as in the sheet', async () => {
  const sections = '[{ name: Opening, repeat: 2, steps: [] }, { name: Practice, steps: [{ pose: tadasana }] }, { name: Close in silence, steps: [] }]';
  await add(`asanakit: 4\nkind: sheet\nid: monday\nname: Monday\nsections: ${sections}\nposes: [{ id: tadasana, hash: ${await libraryHash('tadasana')} }]\n`);
  const titles = ['Opening, 2 rounds', 'Practice', 'Close in silence'];
  for (const address of ['#/sheet/monday', '#/sheet/monday/print']) {
    await open(address);
    expect(await page.locator('.desk').getByRole('heading').allTextContents()).toEqual(titles);
    expect(await page.locator('.paper-picture [data-section]').evaluateAll((all) => all.map((one) => one.getAttribute('data-section')))).toEqual(['Opening', 'Practice', 'Close in silence']);
  }
  await page.setViewportSize(PHONE);
  await page.goto(`${secureStudio()}/#/sheet/monday`);
  await page.locator('.step').first().waitFor();
  expect(await page.locator('.section-line').allTextContents()).toEqual(['Opening2 rounds', 'Practice', 'Close in silence']);
  expect(await page.locator('.sheet-section ol').count()).toBe(1);
});

describe('Fit to', () => {
  it('puts a sheet of three pages on two, in A4 and in Letter', async () => {
    await open(HATHA);
    await pagesAre(3);
    await fitTo('Two pages');
    await pagesAre(2);
    await page.getByText('4, chosen to fit').waitFor();
    expect(await printedSizes()).toEqual(['210 x 297', '210 x 297']);
    await select('Paper').selectOption('letter');
    await page.getByText('5, chosen to fit').waitFor();
    await pagesAre(2);
    expect(await printedSizes()).toEqual(['216 x 279', '216 x 279']);
  });

  it('says when a sheet does not fit, and prints nothing before that is decided', async () => {
    await open(ASHTANGA);
    await fitTo('Two pages');
    await said('This sheet should have 2 pages at most, and it needs 4.');
    expect(await button('Print').isDisabled()).toBe(true);
    await button('Free').click();
    expect(await radio('Free').isChecked()).toBe(true);
    await page.waitForFunction(() => document.querySelector('.message') === null);
    await button('Print').click();
    await page.waitForFunction(() => (window as unknown as { printed: number }).printed === 1);
  });

  it('Free begins with the pages that are seen, and then goes by asanas in a row', async () => {
    await open(SALUTATION);
    await pagesAre(2);
    await fitTo('One page');
    await pagesAre(1);
    await fitTo('Free');
    expect(await select('Asanas per row').inputValue()).toBe('5');
    await select('Asanas per row').selectOption('2');
    await page.waitForFunction(() => document.querySelectorAll('.paper').length > 2);
  });
});

it('prints what is chosen now, also when the pages are still being laid out', async () => {
  await open(HATHA);
  await page.evaluate(async () => {
    Object.assign(window, { print: () => Object.assign(window, { sheets: document.querySelectorAll('.paper').length }) });
    const press = (name: string): void => [...document.querySelectorAll('button')].find(({ textContent }) => textContent === name)?.click();
    [...document.querySelectorAll<HTMLElement>('.strip-item')].find(({ textContent }) => textContent === 'Two pages')?.click();
    // Sooner than any finger, and before the pages come to rest.
    await new Promise((resolve) => setTimeout(resolve, 20));
    press('Print');
  });
  await page.waitForFunction(() => (window as unknown as { sheets?: number }).sheets === 2);
});

describe('the printed pages', () => {
  it('have the size of the paper with nothing of the Studio around them, from the sheet view too', async () => {
    await open('#/sheet/hatha-beginner');
    expect(await printedSizes()).toEqual(['210 x 297', '210 x 297', '210 x 297']);
    await open(HATHA);
    await select('Orientation').selectOption('landscape');
    await page.locator('.paper[data-format="a4-landscape"]').first().waitFor();
    const count = await page.locator('.paper').count();
    // An empty page after each would double the number.
    expect(await printedSizes()).toEqual(Array.from({ length: count }, () => '297 x 210'));
    await page.setViewportSize(PHONE);
    expect(await printedSizes()).toEqual(Array.from({ length: count }, () => '297 x 210'));
  });

  it('fill the paper from edge to edge, but for a pixel', async () => {
    await open(HATHA);
    await page.emulateMedia({ media: 'print' });
    await page.setViewportSize({ width: 794, height: 1123 });
    const { x, y, width } = await page.locator('.paper-picture').first().boundingBox() ?? {};
    expect([x, y, width]).toEqual([1, 0, 792]);
    for (const hidden of ['.navigation', '.toolbar', '.print-side', '.print-bar', '.desk-tools']) {
      expect(await page.locator(hidden).first().isVisible(), hidden).toBe(false);
    }
  });
});

describe('what is chosen', () => {
  it('stays in an own sheet, without anything that was not chosen', async () => {
    await addOwn();
    await open('#/sheet/monday/print');
    await select('Paper').selectOption('letter');
    await select('Style').selectOption('Outline');
    await box('Breaths and sides').click();
    await page.getByRole('textbox', { name: 'Footer' }).fill('Tuesday, 18:00');
    await page.locator('.paper-picture', { hasText: 'Tuesday, 18:00' }).first().waitFor();
    await expect.poll(async () => (await store.read('sheet', 'monday'))?.text).toContain('footer: Tuesday, 18:00');
    expect(await storedPrint()).toEqual({ paper: 'letter', style: 'outline', show: { breath: false, count: false, side: false } });
    await page.reload();
    await page.locator('.paper[data-format="letter-portrait"]').first().waitFor();
    expect(await box('Breaths and sides').isChecked()).toBe(false);
  });

  it('is stored when somebody leaves at once', async () => {
    await addOwn();
    await page.goto(`${secureStudio()}/#/sheet/monday`);
    await button('Print').click();
    await page.locator('.paper[data-format="a4-portrait"]').first().waitFor();
    await select('Paper').selectOption('letter');
    await button('Back').click();
    await expect.poll(() => storedPrint(), { timeout: 5000 }).toEqual({ paper: 'letter' });
  });

  it('is stored when it is chosen in the moment in which the page appears', async () => {
    await addOwn();
    await page.addInitScript(() => {
      const waiting = new MutationObserver(() => {
        const paper = [...document.querySelectorAll('select')].find((one) => [...one.options].some(({ value }) => value === 'letter'));
        if (paper === undefined) return;
        waiting.disconnect();
        paper.value = 'letter';
        paper.dispatchEvent(new Event('change', { bubbles: true }));
      });
      waiting.observe(document, { childList: true, subtree: true });
    });
    await page.goto(`${secureStudio()}/#/sheet/monday/print`);
    await expect.poll(() => storedPrint(), { timeout: 5000 }).toEqual({ paper: 'letter' });
  });

  it('of a bundled or a received sheet counts for this print, and stores nothing', async () => {
    await open(HATHA);
    await page.getByText('This sheet belongs to the Library, so your choices count for this print only.').waitFor();
    await select('Paper').selectOption('letter');
    await page.locator('.paper[data-format="letter-portrait"]').first().waitFor();
    const received = await addOwn('received');
    await open('#/sheet/monday/print');
    await page.getByText('This sheet was shared with you').waitFor();
    await box('Numbers').click();
    await page.waitForTimeout(700);
    expect((await store.list()).objects).toEqual([received]);
  });

  it('goes into a copy when the sheet was changed elsewhere meanwhile, and says so', async () => {
    const was = await addOwn();
    await open('#/sheet/monday/print');
    await select('Paper').selectOption('letter');
    await expect.poll(() => storedPrint()).toEqual({ paper: 'letter' });
    const now = await store.read('sheet', 'monday');
    if (now === undefined) throw new Error('the sheet is gone');
    await store.change([{ do: 'replace', was: now, ...mine(was.text.replace('name: Monday', 'name: Friday')), bases: [] }]);
    await select('Orientation').selectOption('landscape');
    await said('This sheet was changed or deleted elsewhere meanwhile.');
    expect((await store.read('sheet', 'monday'))?.name).toBe('Friday');
    await button('Open the copy').click();
    await page.getByRole('heading', { level: 1, name: /Monday/ }).waitFor();
  });
});

describe('the desk', () => {
  const scrolled = (): Promise<{ readonly left: number; readonly top: number }> =>
    page.locator('.desk').evaluate(({ scrollLeft, scrollTop }) => ({ left: scrollLeft, top: scrollTop }));

  it('has named controls for the size and the place of a page', async () => {
    await open(HATHA);
    const width = async (): Promise<number> => (await page.locator('.paper').first().boundingBox())?.width ?? 0;
    const readable = await width();
    expect(await button('Zoom out').getAttribute('aria-disabled')).toBe('true');
    await button('Zoom in').click();
    await expect.poll(width).toBeGreaterThan(readable * 1.2);
    const before = await scrolled();
    await button('Move down').click();
    await button('Move right').click();
    await expect.poll(async () => (await scrolled()).top).toBeGreaterThan(before.top);
    await button('Fit page').click();
    await expect.poll(width).toBeCloseTo(readable, 0);
    await page.getByText('The page is larger than this window').waitFor();
  });

  it('keeps the step in view when the pages change', async () => {
    await open(ASHTANGA);
    await page.locator('[data-cell="40"]').evaluate((cell) => cell.scrollIntoView({ block: 'center' }));
    await fitTo('Two pages');
    await pagesAre(4);
    const inView = await page.locator('.desk').evaluate((desk) => {
      const { top, bottom } = desk.getBoundingClientRect();
      return [...desk.querySelectorAll<SVGElement>('[data-cell]')]
        .filter((cell) => { const box = cell.getBoundingClientRect(); return box.bottom > top && box.top < bottom; })
        .map((cell) => Number(cell.dataset['cell']));
    });
    expect(Math.min(...inView)).toBeLessThanOrEqual(40);
    expect(Math.max(...inView)).toBeGreaterThanOrEqual(36);
  });
});

it('on a phone has the page first, then the choices, and Print in reach at the bottom', async () => {
  await page.setViewportSize(PHONE);
  await open(HATHA);
  await button('Print').waitFor();
  const top = async (selector: string): Promise<number> => (await page.locator(selector).boundingBox())?.y ?? NaN;
  expect(await top('.desk')).toBeLessThan(await top('.desk-tools'));
  expect(await top('.desk-tools')).toBeLessThan(await top('.print-tools'));
  const bar = await page.locator('.print-bar').boundingBox();
  expect((bar?.y ?? 0) + (bar?.height ?? 0)).toBe(PHONE.height);
  expect(await page.getByRole('navigation').isVisible()).toBe(false);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  const heights = await page.getByRole('main').locator('button, select, label.check-row').evaluateAll((all) => all.map((one) => one.getBoundingClientRect().height));
  expect(Math.min(...heights)).toBeGreaterThanOrEqual(44);
  await button('Print').click();
  await expect.poll(printed).toBe(1);
});
