import { readFile } from 'node:fs/promises';
import type { Browser, BrowserContext, Locator, Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { launch } from '../../../tests/browser/chromium.js';
import { firstChangeOn } from '../../../tests/browser/first-change.js';
import { askDatabase, openTab } from '../../../tests/browser/store-tab.js';
import { insecureStudio, secureStudio } from '../../../tests/browser/studio.js';
import { titleIs } from '../../../tests/browser/window-title.js';
import { bundledSheets, ownVariation } from '../../../tests/shared-documents.js';
import { olderTadasana, type Drawing } from '../../../tests/site.js';
import { bundledText, libraryHash, mine, mixedSheetText, poseText } from '../../../tests/store-documents.js';
import { packLink } from '../../share/codec.js';
import { checkedDocument } from '../../engine/documents.js';
import type { Source } from '../../engine/work.js';
import type { ObjectStore } from '../../store/objects.js';

const PHONE = { width: 390, height: 844 };
const LAPTOP = { width: 1280, height: 800 };
const HALF = 'asanakit: 4\nkind: sheet\nid: half\nname: Half finished\nsections: [{ name: Practice, steps: [] }]\n';
const OLD = await olderTadasana();
const PIN = await libraryHash('tadasana');

/** Tadasana as a pin, Palm whole, and a variation of an asana of the Library. */
const sheetWith = (pin: string): string => mixedSheetText({ pin, base: PIN }).replace('extends: { id: tree', 'extends: { id: tadasana');
const SHEET = sheetWith(PIN);

let browser: Browser;
let context: BrowserContext;
let other: Page;
let store: ObjectStore;
let page: Page;

beforeAll(async () => {
  browser = await launch();
});

afterAll(() => browser.close());

beforeEach(async () => {
  context = await browser.newContext({ viewport: PHONE });
  ({ page: other, store } = await openTab(context));
  page = await context.newPage();
});

afterEach(() => context.close());

const firstChange = (): Locator => firstChangeOn(page);

const addressOf = async (source: Source, home = `${secureStudio()}/`): Promise<string> => {
  const packed = await packLink(source, home);
  if ('fault' in packed) throw new Error(packed.fault.code);
  return packed.link;
};

const openLink = async (source: Source): Promise<void> => {
  await page.goto(await addressOf(source));
};

const heading = (name: string): Locator => page.getByRole('heading', { level: 1, name, exact: true });
const button = (name: string): Locator => page.getByRole('button', { name, exact: true });
const said = (text: string): Promise<void> => page.locator('.message', { hasText: text }).waitFor();
const focused = (): Promise<string | undefined> => page.evaluate(() => document.activeElement?.tagName);

/** The site of a later day, on which this drawing has been replaced in the Library. */
const serve = (drawing: Drawing): Promise<unknown> => page.route(`**${drawing.path}`, (route) => route.fulfill({ contentType: 'application/json', body: drawing.text }));

/** Everything that is stored, as it is. */
const everything = async (): Promise<string> => JSON.stringify([
  await store.list(), await store.deleted(), await store.versions('sheet', 'half'), await askDatabase(other, 'get', ['sheet', 'half']),
]);

describe('a link', () => {
  it('opens at once and changes nothing on the device before a button is tapped', async () => {
    const [half] = await store.change([{ do: 'add', ...mine(HALF) }]);
    await store.change([{ do: 'replace', was: half, ...mine(HALF.replace('steps: []', 'steps: [], repeat: 2')) }]);
    const before = await everything();
    await openLink({ text: SHEET });
    await heading('Mixed').waitFor();
    await page.locator('.sheet-head').getByText('Shared with you').waitFor();
    await titleIs(page, 'Mixed');
    expect(await page.locator('.step-name').allTextContents()).toEqual(['Mountain Pose', 'Palm', 'Low tree']);
    await page.locator('.figure-drawing > svg').first().waitFor();
    await page.reload();
    await page.locator('.step').first().waitFor();
    await page.setViewportSize(LAPTOP);
    await page.locator('.step').first().waitFor();
    expect(await everything()).toBe(before);
    await button('Keep').click();
    await said('This sheet is in My work.');
    expect(await store.read('sheet', 'half')).toMatchObject({ name: 'Half finished' });
    expect((await store.list()).objects).toHaveLength(2);
  });

  it('to a sheet can be kept as it came, once, and opened from My work', async () => {
    await openLink({ text: SHEET });
    await button('Keep').dblclick();
    await said('This sheet is in My work.');
    expect(await button('Keep').count()).toBe(0);
    await expect.poll(focused).toBe('H1');
    const { objects: [kept], objects } = await store.list();
    expect(objects).toHaveLength(1);
    expect(kept).toMatchObject({ id: 'mixed', origin: 'received' });
    expect(kept?.bases).toHaveLength(1);
    await button('Open it').click();
    await page.waitForURL('**/#/sheet/mixed');
    await page.locator('.sheet-head').getByText('Shared with you').waitFor();
    expect(await button('Keep').count()).toBe(0);
  });

  it('to a sheet can be edited without being kept, and is stored with the first change', async () => {
    await openLink({ text: SHEET });
    await button('Edit').click();
    await firstChange().waitFor();
    expect(await page.locator('.no-figure').count()).toBe(0);
    await page.reload();
    await firstChange().waitFor();
    expect((await store.list()).objects).toEqual([]);
    await button('Back').click();
    await button('Keep').waitFor();
    await button('Edit').click();
    await button('Rename').click();
    await page.getByLabel('Name of this sheet').fill('Mine');
    await expect.poll(async () => (await store.list()).objects).toMatchObject([{ kind: 'sheet', name: 'Mine', origin: 'made-here' }]);
    await button('Back').click();
    await page.waitForURL(/#\/sheet\/mixed-[a-z2-9]{5}$/);
    await heading('Mine').waitFor();
    expect((await store.list()).objects).toHaveLength(1);
    await page.goBack();
    await button('Keep').waitFor();
  });

  it('to a sheet can be printed from its editor before anything of it is stored', async () => {
    await openLink({ text: SHEET });
    await button('Edit').click();
    await firstChange().waitFor();
    await button('Preview').click();
    await page.locator('.paper').first().waitFor();
    expect((await store.list()).objects).toEqual([]);
    await button('Back').click();
    await firstChange().waitFor();
  });

  it('to an asana shows it large, and a change of it that is saved is a variation', async () => {
    await openLink(await ownVariation());
    await heading('Low mountain').waitFor();
    await page.locator('.figure-stage svg').first().waitFor();
    expect(await page.locator('[lang="sa-Latn"]').textContent()).toBe('Tāḍāsana');
    await button('Edit').click();
    await heading('Edit Low mountain').waitFor();
    await button('Back').click();
    await button('Keep').click();
    await said('This asana is in My work.');
    await button('Open it').click();
    await page.waitForURL('**/#/asana/low-mountain');
    await page.getByRole('radiogroup', { name: 'Seen from' }).waitFor();
    await page.goBack();
    await button('Edit').click();
    await page.getByLabel('Name', { exact: true }).fill('Mine');
    await button('Save').click();
    await page.getByRole('dialog').getByRole('button', { name: 'Save', exact: true }).click();
    await expect.poll(async () => (await store.list()).objects.filter(({ kind }) => kind === 'pose').map(({ name, origin }) => [name, origin]).toSorted())
      .toEqual([['Low mountain', 'received'], ['Mine', 'made-here']]);
    await page.waitForURL(/#\/asana\/low-mountain-[a-z2-9]{5}$/);
  });

  it('to an asana of the Library says so, and opens it there', async () => {
    await openLink({ text: bundledText('virabhadrasana-b') });
    await said('This asana is in the Library.');
    await button('Open it').click();
    await page.waitForURL('**/#/asana/virabhadrasana-b');
  });

  it('replaces the one that is open, and Back leads to the one before', async () => {
    await openLink({ text: SHEET });
    await heading('Mixed').waitFor();
    const next = await addressOf({ text: poseText('palm', 'Palm') });
    await page.evaluate((address) => { location.href = address; }, next);
    await heading('Palm').waitFor();
    expect(await page.locator('.step').count()).toBe(0);
    await page.goBack();
    await heading('Mixed').waitFor();
  });

  it('that was cut says what helps, and leads to where the whole one can be pasted', async () => {
    const link = await addressOf({ text: SHEET });
    await page.goto(link.slice(0, -20));
    await said('A part of this link is missing or was changed on the way. Copy the whole link again.');
    await heading('Shared with you').waitFor();
    expect(await page.locator('.sheet-commands').getByRole('button').count()).toBe(0);
    await page.getByRole('link', { name: 'Paste the link' }).click();
    await page.getByLabel('Or paste a link or a text').fill(` ${link}\n`);
    await button('Open').click();
    await heading('Mixed').waitFor();
    expect(page.url()).toBe(link);
  });

  it('without https says why nothing can be opened', async () => {
    await page.goto(await addressOf({ text: SHEET }, `${insecureStudio()}/`));
    await said('Studio can keep your work only on a page whose address begins with https.');
  });
});

describe('Print of what came', () => {
  const printIt = async (): Promise<void> => {
    await button('Print').click();
    await heading('Print preview').waitFor();
    await page.locator('.paper').first().waitFor();
  };

  it('shows the pages of a link and takes choices for this print, and nothing is stored', async () => {
    await openLink({ text: SHEET });
    const link = page.url();
    await printIt();
    await expect.poll(focused).toBe('H1');
    await expect.poll(() => page.title()).toBe('Mixed, print preview - asanakit Studio');
    await page.getByText('This sheet was shared with you, so your choices count for this print only').waitFor();
    await page.getByRole('combobox', { name: 'Paper' }).selectOption('letter');
    await page.locator('.paper[data-format="letter-portrait"]').first().waitFor();
    await button('Back').click();
    await heading('Mixed').waitFor();
    await expect.poll(async () => [await focused(), page.url(), await page.title()]).toEqual(['H1', link, 'Mixed - asanakit Studio']);
    await printIt();
    await page.goBack();
    await button('Keep').waitFor();
    expect((await store.list()).objects).toEqual([]);
  });

  it('works for a text that was pasted, and Back leads to it again', async () => {
    await page.goto(`${secureStudio()}/#/import`);
    await page.getByLabel('Or paste a link or a text').fill(SHEET);
    await button('Open').click();
    await printIt();
    await button('Back').click();
    await heading('Mixed').waitFor();
    expect(await button('Keep').count()).toBe(1);
    expect((await store.list()).objects).toEqual([]);
  });

  it('is not there without a figure that can be drawn, or for an asana', async () => {
    await openLink({ text: sheetWith(OLD.hash) });
    await page.locator('.no-figure').waitFor();
    expect(await button('Print').count()).toBe(0);
    await openLink({ text: poseText('palm', 'Palm') });
    await heading('Palm').waitFor();
    expect(await button('Print').count()).toBe(0);
  });
});

describe('what is on the device already', () => {
  it('is named: the same, an older one, another one', async () => {
    const [first] = await store.change([{ do: 'add', text: SHEET, origin: 'received' }]);
    await openLink({ text: SHEET });
    await said('This sheet is in My work.');
    expect(await button('Keep').count()).toBe(0);
    const [second] = await store.change([{ do: 'replace', was: first, ...mine(SHEET.replace('name: Practice', 'name: Morning')), bases: first.bases ?? [] }]);
    await said('You have a newer version of this sheet in My work.');
    await openLink({ text: SHEET.replace('name: Practice', 'name: Evening') });
    await said('You have another version of this sheet in My work.');
    expect(await button('Keep').count()).toBe(0);
    await button('Edit').click();
    await button('Rename').click();
    await page.getByLabel('Name of this sheet').fill('Mine');
    await expect.poll(async () => (await store.list()).objects.length).toBe(2);
    expect(await store.read('sheet', 'mixed')).toEqual(second);
  });

  it('counts for the Library too', async () => {
    const [, hatha] = (await bundledSheets()).find(([id]) => id === 'hatha-beginner') ?? [];
    if (hatha === undefined) throw new Error('no sheet');
    await openLink(hatha);
    await said('This sheet is in the Library.');
    expect(await button('Keep').count()).toBe(0);
    expect(await button('Edit').count()).toBe(1);
  });

  it('stays when it cannot be read', async () => {
    const [kept] = await store.change([{ do: 'add', text: SHEET, origin: 'received' }]);
    await askDatabase(other, 'put', { ...kept, name: 'Another name' });
    await openLink({ text: SHEET });
    await said("Studio cannot read the sheet 'Another name'. It stays on this device as it is.");
    expect(await button('Keep').count()).toBe(0);
    await page.locator('.step').first().waitFor();
  });
});

describe('a sheet that was made with an older drawing', () => {
  it('shows that one, and not the new one of the Library, also after it was kept', async () => {
    await serve(OLD);
    await openLink({ text: sheetWith(OLD.hash) });
    await page.locator('.step').first().waitFor();
    expect(await page.locator('.no-figure').count()).toBe(0);
    const drawn = await page.locator('.figure-drawing').first().locator('svg').first().innerHTML();
    await button('Keep').click();
    await button('Open it').click();
    await page.waitForURL('**/#/sheet/mixed');
    await page.reload();
    expect(await page.locator('.figure-drawing').first().locator('svg').first().innerHTML()).toBe(drawn);
    await openLink({ text: SHEET });
    await page.locator('.step').first().waitFor();
    await page.waitForFunction((before) => {
      const picture = document.querySelector('.figure-drawing svg');
      return picture !== null && picture.innerHTML !== before;
    }, drawn);
  });

  it('says so on the page of the asana, which has the drawing of today, on a phone and on a laptop', async () => {
    await serve(OLD);
    await openLink({ text: sheetWith(OLD.hash) });
    await page.locator('.step-name a').first().click();
    await heading('Mountain Pose').waitFor();
    await said('The sheet has another drawing of this asana and keeps it. This is the one the Library has now.');
    await page.goBack();
    await page.setViewportSize(LAPTOP);
    await page.locator('.step-name a').first().click();
    await said('The sheet has another drawing of this asana and keeps it.');
    await openLink({ text: SHEET });
    await page.setViewportSize(PHONE);
    await page.locator('.step-name a').first().click();
    await heading('Mountain Pose').waitFor();
    expect(await page.locator('.message').count()).toBe(0);
  });

  it('has that drawing in its file too', async () => {
    await serve(OLD);
    await openLink({ text: sheetWith(OLD.hash) });
    await button('Keep').click();
    await page.goto(`${secureStudio()}/#/sheet/mixed/print`);
    await page.locator('.paper').first().waitFor();
    await button('Files').click();
    const [download] = await Promise.all([page.waitForEvent('download'), button('Save sheet file').click()]);
    const text = await readFile(await download.path(), 'utf8');
    const document = checkedDocument(text);
    expect(document.kind === 'sheet' && document.poses.find(({ id }) => id === 'tadasana')).toMatchObject({ figure: { aim: { handL: { azimuth: 90, elevation: 0 } } } });
  });

  it('names the asana when it cannot be loaded, draws nothing in its place, and tries again', async () => {
    await page.route(`**${OLD.path}`, (route) => route.abort('internetdisconnected'));
    await openLink({ text: sheetWith(OLD.hash) });
    await said("The drawing of 'Mountain Pose' could not be loaded. Check the connection and try again.");
    expect(await page.locator('.no-figure').count()).toBe(1);
    expect(await page.locator('.step').count()).toBe(3);
    await page.setViewportSize(LAPTOP);
    await page.locator('.step').first().waitFor();
    expect(await page.locator('.message').count()).toBe(1);
    await page.setViewportSize(PHONE);
    await page.unroute(`**${OLD.path}`);
    await serve(OLD);
    await button('Retry').click();
    await page.locator('.no-figure').waitFor({ state: 'detached' });
    expect(await page.locator('.message').count()).toBe(0);
  });

  it('says so when nobody has the drawing', async () => {
    await openLink({ text: sheetWith(OLD.hash) });
    await page.locator('.no-figure', { hasText: 'The Library has another drawing of this asana than the one this sheet means' }).waitFor();
    expect(await button('Retry').count()).toBe(0);
  });
});

describe('Import', () => {
  const paste = async (text: string): Promise<void> => {
    await page.getByLabel('Or paste a link or a text').fill(text);
    await button('Open').click();
  };

  /** Drops files as the system does it, with an event in the window. */
  const drop = (texts: readonly string[]): Promise<void> => page.evaluate((given) => {
    const dataTransfer = new DataTransfer();
    for (const text of given) dataTransfer.items.add(new File([text], 'mixed.sheet.yaml.txt'));
    const send = (name: string): boolean => document.body.dispatchEvent(new DragEvent(name, { bubbles: true, cancelable: true, dataTransfer }));
    send('dragover');
    if (send('drop')) throw new Error('the browser would open the file itself');
  }, texts);

  beforeEach(async () => {
    await page.goto(`${secureStudio()}/#/import`);
    await heading('Import').waitFor();
  });

  it('takes a file, shows it, stores nothing, and leads back to another choice', async () => {
    expect(await button('Open').isDisabled()).toBe(true);
    const choosing = page.waitForEvent('filechooser');
    await button('Choose a file').click();
    await (await choosing).setFiles({ name: 'mixed.sheet.yaml.txt', mimeType: 'text/plain', buffer: Buffer.from(SHEET) });
    await heading('Mixed').waitFor();
    await expect.poll(focused).toBe('H1');
    expect((await store.list()).objects).toEqual([]);
    await button('Import something else').click();
    await heading('Import').waitFor();
    await expect.poll(focused).toBe('H1');
  });

  it('takes a text and a dropped file', async () => {
    await paste(poseText('palm', 'Palm'));
    await heading('Palm').waitFor();
    await button('Import something else').click();
    await heading('Import').waitFor();
    await drop([SHEET]);
    await heading('Mixed').waitFor();
    await button('Keep').click();
    await said('This sheet is in My work.');
  });

  it('says what is wrong and keeps what was typed', async () => {
    await paste('See you on Tuesday');
    await said('There is no sheet and no asana in this.');
    expect(await page.getByLabel('Or paste a link or a text').inputValue()).toBe('See you on Tuesday');
    await paste('asanakit: 3\nid: tree');
    await said('This was made with an earlier asanakit and cannot be opened here.');
    await drop([SHEET, SHEET]);
    await said('Studio opens one file at a time.');
    await paste(mixedSheetText({ base: PIN }).replace('extends: { id: tree', 'extends: { id: tadasana'));
    await said("This sheet uses the asana 'tadasana' and does not bring its drawing, so it is not opened.");
    expect((await store.list()).objects).toEqual([]);
  });

  it('shows on a laptop where a file can be dropped, and when it is over the window', async () => {
    expect(await page.getByText('Or drop a file here').isVisible()).toBe(false);
    await page.setViewportSize(LAPTOP);
    await page.getByText('Or drop a file here').waitFor();
    await page.evaluate(() => {
      const dataTransfer = new DataTransfer();
      dataTransfer.items.add(new File(['a'], 'a'));
      document.body.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer }));
    });
    await page.locator('.file-area[data-over="true"]').waitFor();
    await page.evaluate(() => {
      const dataTransfer = new DataTransfer();
      dataTransfer.items.add(new File(['a'], 'a'));
      document.body.dispatchEvent(new DragEvent('dragleave', { bubbles: true, dataTransfer }));
    });
    await page.locator('.file-area[data-over="false"]').waitFor();
  });
});

it('nothing on the page is wider than a phone, and every command is large enough for a finger', async () => {
  const check = async (): Promise<void> => {
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
    const heights = await page.getByRole('main').locator('button, label.check-row').evaluateAll((all) => all.map((one) => one.getBoundingClientRect().height));
    expect(Math.min(...heights)).toBeGreaterThanOrEqual(44);
  };
  await openLink({ text: SHEET });
  await button('Keep').waitFor();
  await check();
  await page.goto(`${secureStudio()}/#/import`);
  await button('Choose a file').waitFor();
  await check();
});
