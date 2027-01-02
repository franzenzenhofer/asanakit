import { readFile } from 'node:fs/promises';
import type { Browser, BrowserContext, Locator, Page } from 'playwright';
import { extractText, getDocumentProxy } from 'unpdf';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { launch } from '../../../tests/browser/chromium.js';
import { openTab } from '../../../tests/browser/store-tab.js';
import { secureStudio } from '../../../tests/browser/studio.js';
import { bundledText, libraryHash, mine, mixedSheetText, poseOf, poseText, writtenPrint } from '../../../tests/store-documents.js';
import { asanaPicture } from '../../engine/asana-file.js';
import type { ObjectStore } from '../../store/objects.js';
import type { StoredObject } from '../../store/record.js';

const HATHA = '#/sheet/hatha-beginner/print';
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
  context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  ({ store } = await openTab(context));
  page = await context.newPage();
});

afterEach(() => context.close());

const open = async (address: string): Promise<void> => {
  await page.goto(`${secureStudio()}/${address}`);
  await page.locator('.paper').first().waitFor();
};

const button = (name: string): Locator => page.getByRole('button', { name, exact: true });

const said = (text: string): Promise<void> => page.locator('.message', { hasText: text }).waitFor();

interface Saved {
  readonly name: string;
  readonly bytes: Buffer;
}

const savedBy = async (name: string): Promise<Saved> => {
  const [download] = await Promise.all([page.waitForEvent('download'), button(name).click()]);
  return { name: download.suggestedFilename(), bytes: await readFile(await download.path()) };
};

/** Width and height stand at the same place in every PNG. */
const pixelsOf = ({ bytes }: Saved): readonly [number, number] => {
  expect(bytes.subarray(1, 4).toString()).toBe('PNG');
  return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
};

/** What the store of a device that has nothing makes of a file. */
const onEmptyDevice = async (text: string): Promise<StoredObject | undefined> => {
  const device = await browser.newContext();
  try {
    const { store: empty } = await openTab(device);
    const [{ kind, id }] = await empty.change([{ do: 'add', text, origin: 'received' }]);
    return await empty.read(kind, id);
  } finally {
    await device.close();
  }
};

/** An own sheet with a pin, an own asana and a variation of one. */
const addMixed = async (name = 'Mixed'): Promise<StoredObject> => {
  const [tree] = await store.change([{ do: 'add', ...mine(poseText('tree', 'Tree')) }]);
  const text = mixedSheetText({ pin: await libraryHash('tadasana'), base: tree.hash }).replace('name: Mixed', `name: ${JSON.stringify(name)}`);
  return (await store.change([{ do: 'add', ...mine(text) }]))[0];
};

describe('PDF', () => {
  it('has the pages of the preview with words that can be searched, and nothing of it is loaded before', async () => {
    const loaded: string[] = [];
    page.on('request', (request) => loaded.push(new URL(request.url()).pathname));
    await open(ASHTANGA);
    await button('PDF').waitFor();
    await page.waitForLoadState('networkidle');
    const before = loaded.length;
    const file = await savedBy('PDF');
    expect(loaded.slice(before).filter((path) => path.endsWith('.js')).length).toBeGreaterThan(0);
    expect(file.name).toBe('Ashtanga Primary Series.pdf');
    const pdf = await getDocumentProxy(new Uint8Array(file.bytes));
    expect(pdf.numPages).toBe(await page.locator('.paper').count());
    const { text } = await extractText(pdf, { mergePages: true });
    expect(text.normalize('NFC')).toContain('V\u012Brabhadr\u0101sana');
    const { width, height } = (await pdf.getPage(1)).getViewport({ scale: 25.4 / 72 });
    expect([width, height].map(Math.round)).toEqual([210, 297]);
  });

  it('shows what was chosen, also when the pages are not laid out anew yet', async () => {
    await open(HATHA);
    await page.getByRole('combobox', { name: 'Paper' }).selectOption('letter');
    const { bytes } = await savedBy('PDF');
    const { width, height } = (await (await getDocumentProxy(new Uint8Array(bytes))).getPage(1)).getViewport({ scale: 25.4 / 72 });
    expect([width, height].map(Math.round)).toEqual([216, 279]);
  });

  it('says when there is no connection, and is there after Retry', async () => {
    await open(HATHA);
    await button('PDF').waitFor();
    await context.setOffline(true);
    await button('PDF').click();
    await said('could not be loaded, so no file was made. Check your connection.');
    await context.setOffline(false);
    expect((await savedBy('Retry')).name).toBe('Hatha Beginner Flow.pdf');
    await expect.poll(() => page.locator('.message').count()).toBe(0);
  });

  it('names a character that the font does not have', async () => {
    await addMixed('Calm \u{1F64F}');
    await open('#/sheet/mixed/print');
    for (const name of ['PDF', 'PNG']) {
      await button(name).click();
      await said('has no character "\u{1F64F}" (U+1F64F)');
      await expect.poll(() => button(name).isEnabled()).toBe(true);
      await page.reload();
    }
  });

  it('has after Retry what is on the page then, and not what was there when it failed', async () => {
    await open(HATHA);
    const footer = page.getByRole('textbox', { name: 'Footer' });
    await footer.fill('\u5C71');
    await button('PDF').click();
    await said('has no character "\u5C71"');
    await footer.fill('Tuesday');
    await page.locator('.paper-picture', { hasText: 'Tuesday' }).first().waitFor();
    const { bytes } = await savedBy('Retry');
    const { text } = await extractText(await getDocumentProxy(new Uint8Array(bytes)), { mergePages: true });
    expect(text).toContain('Tuesday');
  });

  it('is not offered again by a message while the sheet does not fit', async () => {
    await open(ASHTANGA);
    await page.getByRole('textbox', { name: 'Footer' }).fill('\u5C71');
    await button('PDF').click();
    await said('has no character "\u5C71"');
    expect(await button('Retry').count()).toBe(1);
    await page.getByRole('radiogroup', { name: 'Fit to' }).getByText('One page', { exact: true }).click();
    await said('This sheet should have 1 page at most');
    expect(await button('Retry').count()).toBe(0);
  });

  it('is not there before it is decided what to do with a sheet that does not fit', async () => {
    await open(ASHTANGA);
    await page.getByRole('radiogroup', { name: 'Fit to' }).getByText('One page', { exact: true }).click();
    await said('This sheet should have 1 page at most');
    for (const name of ['Print', 'PDF', 'PNG']) expect(await button(name).isDisabled(), name).toBe(true);
    expect(await button('Files').isEnabled()).toBe(true);
  });
});

describe('a choice that the pages have not followed yet', () => {
  /** Sooner than any finger, and before the pages come to rest. */
  const chooseOnePageAnd = (command: string): Promise<void> => page.evaluate(async (name) => {
    [...document.querySelectorAll<HTMLElement>('.strip-item')].find(({ textContent }) => textContent === 'One page')?.click();
    await new Promise((resolve) => setTimeout(resolve, 20));
    [...document.querySelectorAll('button')].find(({ textContent }) => textContent === name)?.click();
  }, command);

  it.each(['PDF', 'Save page 2'])('makes no file when the sheet does not fit it: %s', async (command) => {
    const downloads: string[] = [];
    page.on('download', (download) => downloads.push(download.suggestedFilename()));
    await open(ASHTANGA);
    if (command !== 'PDF') await button('PNG').click();
    await chooseOnePageAnd(command);
    await said('No file was made. This sheet should have 1 page at most, and it needs 4.');
    expect(downloads).toEqual([]);
  });

  it('prints nothing either', async () => {
    await page.addInitScript(() => { Object.assign(window, { print: () => Object.assign(window, { isPrinted: true }) }); });
    await open(ASHTANGA);
    await chooseOnePageAnd('Print');
    await said('This sheet should have 1 page at most');
    expect(await page.evaluate(() => 'isPrinted' in window)).toBe(false);
  });
});

/**
 * The larger share of ink in one picture that has none in the other within 6 dots, half a millimetre. The end of a long line may
 * drift by 2 or 3, because a page and a canvas add up the widths of letters a little differently. Runs in the page.
 */
const strayInk = (pictures: readonly Buffer[]): Promise<number> => page.evaluate(async (given) => {
  const drawn = await Promise.all(given.map(async (written) => {
    const picture = await createImageBitmap(new Blob([Uint8Array.from(atob(written), (letter) => letter.charCodeAt(0))]));
    const { width, height } = picture;
    const drawing = Object.assign(document.createElement('canvas'), { width, height }).getContext('2d');
    drawing?.drawImage(picture, 0, 0);
    const colors = drawing?.getImageData(0, 0, width, height).data ?? [];
    return { width, height, has: Uint8Array.from({ length: width * height }, (_, at) => ((colors[at * 4] ?? 255) < 176 ? 1 : 0)) };
  }));
  const [one, other] = drawn;
  if (one === undefined || one.width !== other?.width || one.height !== other.height) throw new Error('two sizes');
  const { width } = one;
  const isNear = (ink: Uint8Array, at: number): boolean => {
    for (let down = -6; down <= 6; down += 1) for (let right = -6; right <= 6; right += 1) if (ink[at + down * width + right] === 1) return true;
    return false;
  };
  const strays = (ink: Uint8Array, from: Uint8Array): number => {
    let [all, far] = [0, 0];
    ink.forEach((is, at) => {
      all += is;
      if (is === 1 && from[at] !== 1 && !isNear(from, at)) far += 1;
    });
    return far / all;
  };
  return Math.max(strays(one.has, other.has), strays(other.has, one.has));
}, pictures.map((picture) => picture.toString('base64')));

describe('PNG', () => {
  it('is one picture for each page, in the size a printer wants', async () => {
    await open(HATHA);
    await button('PNG').click();
    const pages = await page.locator('.paper').count();
    expect(await page.getByRole('dialog').getByRole('button', { name: /^Save page/ }).count()).toBe(pages);
    const file = await savedBy('Save page 2');
    expect(file.name).toBe('Hatha Beginner Flow, page 2.png');
    expect(pixelsOf(file)).toEqual([2480, 3508]);
  });

  it('is the page as the browser shows it, words and their weight included', async () => {
    await context.close();
    // Two dots for a pixel: the page then has as many dots as the PNG.
    context = await browser.newContext({ viewport: { width: 1240, height: 1754 }, deviceScaleFactor: 2 });
    page = await context.newPage();
    await open(HATHA);
    await button('PNG').click();
    const { bytes } = await savedBy('Save page 1');
    await page.evaluate(() => {
      const picture = document.querySelector<SVGElement>('.paper-picture');
      if (picture === null) throw new Error('no page');
      document.body.replaceChildren(picture);
      Object.assign(document.body.style, { margin: '0', background: 'white' });
      // On a screen Chromium rounds the widths of letters. The PNG has those of the font, as the PDF has.
      Object.assign(picture.style, { position: 'fixed', inset: '0', width: '1240px', height: '1754px', border: 'none', textRendering: 'geometricPrecision' });
    });
    const shown = await page.screenshot();
    // It is 0.0003. With letters set small and enlarged it was 0.05.
    expect(await strayInk([bytes, shown])).toBeLessThan(0.005);
  });

  it('of a single page is saved at once', async () => {
    await addMixed();
    await open('#/sheet/mixed/print');
    expect((await savedBy('PNG')).name).toBe('Mixed.png');
  });
});

describe('the file of a sheet', () => {
  const fileOf = async (address: string): Promise<Saved> => {
    await open(address);
    await button('Files').click();
    return savedBy('Save sheet file');
  };

  it('of the library has every asana in it, and is the same sheet on an empty device', async () => {
    const { name, bytes } = await fileOf(HATHA);
    expect(name).toBe('hatha-beginner.sheet.yaml');
    const there = await onEmptyDevice(bytes.toString());
    await page.goto(`${secureStudio()}/#/sheet/hatha-beginner`);
    await button('Edit').click();
    await button('Rename').click();
    await page.getByLabel('Name of this sheet').fill('Mine');
    await expect.poll(async () => (await store.list()).objects.length).toBe(1);
    const own = (await store.list()).objects[0];
    // The copy names the exact sheet it was made from.
    expect(own?.text).toContain(there?.hash ?? 'nothing');
  });

  it('of a teacher has their own asanas and variations in it, and the same hash on an empty device', async () => {
    const mixed = await addMixed();
    const { bytes } = await fileOf('#/sheet/mixed/print');
    expect(bytes.toString()).not.toContain('extends:');
    expect((await onEmptyDevice(bytes.toString()))?.hash).toBe(mixed.hash);
  });

  it('has what was chosen a moment ago, and an own sheet is stored before', async () => {
    await addMixed();
    await open('#/sheet/mixed/print');
    await page.getByRole('combobox', { name: 'Paper' }).selectOption('letter');
    await button('Files').click();
    const { bytes } = await savedBy('Save sheet file');
    const stored = await store.read('sheet', 'mixed');
    expect(writtenPrint(stored?.text ?? '')).toEqual({ paper: 'letter' });
    expect((await onEmptyDevice(bytes.toString()))?.hash).toBe(stored?.hash);
  });

  it('has choices for one print too, and nothing is stored', async () => {
    await open(HATHA);
    await page.getByRole('combobox', { name: 'Paper' }).selectOption('letter');
    await button('Files').click();
    const { bytes } = await savedBy('Save sheet file');
    expect(writtenPrint(bytes.toString())).toMatchObject({ paper: 'letter' });
    expect((await store.list()).objects).toEqual([]);
  });
});

describe('the files of an asana', () => {
  const VARIATION = bundledText('virabhadrasana-b').replace(/^id: .*$/m, 'id: my-warrior').replace(/^name: .*$/m, 'name: "Warrior: hips / open"');

  it('are two pictures of what is seen, and the asana itself', async () => {
    const [here] = await store.change([{ do: 'add', ...mine(VARIATION) }]);
    await page.goto(`${secureStudio()}/#/asana/my-warrior`);
    await page.getByText('Left', { exact: true }).click();
    await button('Export').click();
    const svg = await savedBy('Save SVG');
    expect(svg.name).toBe('Warrior hips open.svg');
    expect(svg.bytes.toString()).toBe(asanaPicture({ pose: poseOf(VARIATION), style: 'stick', camera: 'left' }));
    const png = await savedBy('Save PNG');
    expect([png.name, ...pixelsOf(png)]).toEqual(['Warrior hips open.png', 1800, 2400]);
    const file = await savedBy('Save asana file');
    expect(file.name).toBe('my-warrior.pose.yaml');
    expect((await onEmptyDevice(file.bytes.toString()))?.hash).toBe(here.hash);
  });

  /** 60,000 pixels wide, which no browser can hold. */
  it('no picture is better than an empty one: one that the device cannot hold is said', async () => {
    await page.goto(secureStudio());
    expect(await page.evaluate(`import('/export.js').then(({ asanaPng }) => asanaPng({ pose: ${JSON.stringify(poseOf(VARIATION))}, style: 'stick' }, 100))`))
      .toEqual({ fault: { code: 'too-large' } });
  });
});
