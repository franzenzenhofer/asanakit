import { execFile } from 'node:child_process';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import type { Browser, BrowserContext, Locator, Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { launch } from '../../../tests/browser/chromium.js';
import { collectionText } from '../../../tests/browser/collection-tab.js';
import { openTab } from '../../../tests/browser/store-tab.js';
import { secureStudio } from '../../../tests/browser/studio.js';
import { titleIs } from '../../../tests/browser/window-title.js';
import { sheetOfOwn } from '../../../tests/shared-documents.js';
import { mine, poseText } from '../../../tests/store-documents.js';
import { readSeveral } from '../../engine/received-file.js';
import type { readLink } from '../../share/codec.js';
import type { ObjectStore } from '../../store/objects.js';

const PHONE = { width: 390, height: 844 };
const HATHA = '#/sheet/hatha-beginner';
const REPO = fileURLToPath(new URL('../../../../../', import.meta.url));

let browser: Browser;
let context: BrowserContext;
let store: ObjectStore;
let page: Page;

beforeAll(async () => {
  browser = await launch();
});

afterAll(() => browser.close());

beforeEach(async () => {
  context = await browser.newContext({ viewport: PHONE });
  ({ store } = await openTab(context));
  page = await context.newPage();
});

afterEach(() => context.close());

const dialog = (): Locator => page.getByRole('dialog', { name: 'Share' });

const button = (name: string): Locator => page.getByRole('button', { name, exact: true });

const said = (text: string): Promise<void> => dialog().locator('.message', { hasText: text }).waitFor();

const messages = (): Promise<number> => dialog().locator('.message').count();

const commands = (): Promise<string[]> => dialog().locator('.dialog-commands .button').allTextContents();

const field = (): Locator => dialog().getByRole('textbox', { name: 'Link' });

const focused = (): Promise<string | null | undefined> => page.evaluate(() => document.activeElement?.textContent);

const isReady = (): Promise<void> => dialog().getByRole('heading', { name: 'What is included' }).waitFor();

/** The browser hides it at once, and then the address changes. */
const isClosed = (): Promise<unknown> =>
  page.waitForFunction((hash) => location.hash === hash && document.querySelector('dialog') === null, HATHA);

/** Opens a sheet and its dialog, and waits until everything is ready to be handed over. */
const share = async (address = HATHA): Promise<void> => {
  await page.goto(`${secureStudio()}/${address}`);
  await button('Share').click();
  await isReady();
};

const MONDAY = `asanakit: 4
kind: sheet
id: monday
name: Monday
by: Mira
sections:
  - name: Standing
    repeat: 2
    steps:
      - { pose: tree, side: both, count: 5, note: Anna has a bad knee }
      - { pose: palm, count: 3 }
poses:
  - { id: tree, name: Tree, by: Ada, shows: right, figure: { joints: { shinL: 40 } } }
  - { id: palm, name: Palm }
derivedFrom:
  - { id: sunday, name: Sunday, hash: 'sha256:${'0'.repeat(64)}' }
`;

const addSheet = (text: string): Promise<unknown> => store.change([{ do: 'add', ...mine(text) }]);

const allowClipboard = (): Promise<void> => context.grantPermissions(['clipboard-read', 'clipboard-write']);

const copied = async (): Promise<string> => {
  await button('Copy link').click();
  await said('The link is copied.');
  return page.evaluate(() => navigator.clipboard.readText());
};

/** What somebody else reads in a link, in a browser that has nothing of ours. */
const readElsewhere = async (link: string): Promise<{ readonly text: string; readonly stored: number }> => {
  const elsewhere = await browser.newContext();
  try {
    const theirs = await elsewhere.newPage();
    await theirs.goto(link);
    const codec = await theirs.evaluateHandle(`import('/codec.js')`);
    const reading = await codec.evaluate((inPage, given) => (inPage as { readLink: typeof readLink }).readLink(given), link);
    if ('fault' in reading) throw new Error(reading.fault.code);
    const { store: theirStore } = await openTab(elsewhere);
    return { text: reading.text, stored: (await theirStore.list()).objects.length };
  } finally {
    await elsewhere.close();
  }
};

/** What the page gave to the share dialog of the device. */
interface Shared {
  readonly url?: string;
  readonly title?: string;
  readonly files?: readonly { readonly name: string; readonly type: string; readonly text: string }[];
}

/**
 * No headless browser has a share dialog, so the test puts one there. Like the one of a phone it is given something and then
 * is used, closed or refuses. Nothing leaves the page.
 */
const withShareDialog = (answer: 'used' | 'AbortError' | 'NotAllowedError'): Promise<unknown> => page.addInitScript((given) => {
  const shared: unknown[] = [];
  Object.assign(window, { shared });
  Object.assign(Navigator.prototype, {
    canShare: () => true,
    share: async ({ files, ...data }: ShareData) => {
      const read = await Promise.all((files ?? []).map(async (file) => ({ name: file.name, type: file.type, text: await file.text() })));
      shared.push({ ...data, ...(files === undefined ? {} : { files: read }) });
      if (given !== 'used') throw new DOMException('Permission denied', given);
    },
  });
}, answer);

/** What was given to it, after it was opened once. */
const given = async (): Promise<Shared> => {
  await page.waitForFunction(() => (window as unknown as { shared: unknown[] }).shared.length === 1);
  return page.evaluate(() => (window as unknown as { shared: [Shared] }).shared[0]);
};

describe('the dialog', () => {
  it('shows how the sheet begins and says what goes along, before anything is tapped', async () => {
    await addSheet(MONDAY);
    await share('#/sheet/monday');
    expect(await dialog().getByRole('heading').allTextContents()).toEqual(['Share', 'Monday', 'Standing', 'What is included']);
    expect(await dialog().locator('.share-step').allTextContents()).toEqual(['Tree', 'Palm']);
    expect(await dialog().locator('.share-hold').allTextContents()).toEqual(['R + L, 5 breaths', '3 breaths']);
    await dialog().getByText('2 asanas, 2 of them not in the Library, 1 note', { exact: true }).waitFor();
    expect(await dialog().locator('.share-rows > div').allTextContents()).toEqual([
      'Not in the LibraryTree, Palm', 'Made fromSunday', 'People namedMira, Ada', 'Name of the filemonday.sheet.yaml',
    ]);
    await dialog().getByText('Anyone who has the link can read it.').waitFor();
  });

  it('has all commands in view on a phone, large enough for a finger, and nothing is cut off at the side', async () => {
    await withShareDialog('used');
    await addSheet(MONDAY);
    await share('#/sheet/monday');
    expect(await commands()).toEqual(['Send link', 'Send file', 'Copy link', 'Download file']);
    const boxes = await dialog().locator('button, label').evaluateAll((all) =>
      all.map((one) => one.getBoundingClientRect()).map(({ bottom, height }) => ({ bottom, height })));
    expect(Math.min(...boxes.map(({ height }) => height))).toBeGreaterThanOrEqual(44);
    expect(Math.max(...(await dialog().locator('.dialog-commands .button').evaluateAll((all) => all.map((one) => one.getBoundingClientRect().bottom)))))
      .toBeLessThanOrEqual(PHONE.height);
    expect(await dialog().evaluate((one) => one.scrollWidth - one.clientWidth)).toBe(0);
  });

  it('keeps the focus inside, closes with Escape, and gives the focus back to Share', async () => {
    await share();
    expect(new URL(page.url()).hash).toBe(`${HATHA}/share`);
    await titleIs(page, 'Share Hatha Beginner Flow');
    for (let press = 0; press < 8; press += 1) {
      await page.keyboard.press('Tab');
      // Between the last control and the first one the browser puts the focus on its own frame, where the page has none.
      expect(await page.evaluate(() => document.activeElement === document.body || document.activeElement?.closest('dialog') !== null)).toBe(true);
    }
    await page.keyboard.press('Escape');
    await isClosed();
    await expect.poll(focused).toBe('Share');
    await titleIs(page, 'Hatha Beginner Flow');
  });

  it('closes with Back and with Close, and gives the focus back too', async () => {
    await share();
    await page.goBack();
    await isClosed();
    await expect.poll(focused).toBe('Share');
    await button('Share').click();
    await button('Close').click();
    await isClosed();
    await expect.poll(focused).toBe('Share');
  });

  it('that was opened by its address leads to the sheet when it closes', async () => {
    await page.goto(`${secureStudio()}/${HATHA}/share`);
    await isReady();
    await button('Close').click();
    await isClosed();
    expect(await page.getByRole('heading', { level: 1 }).textContent()).toBe('Hatha Beginner Flow');
  });

  it('asks the server for nothing but the files of the Studio, and for nothing at all once something is handed over', async () => {
    await allowClipboard();
    const asked: string[] = [];
    page.on('request', (request) => {
      const url = new URL(request.url());
      if (url.protocol !== 'blob:') asked.push(`${request.method()} ${url.pathname}${url.search}${request.postData() ?? ''}`);
    });
    await share();
    const before = asked.length;
    await copied();
    await button('Download file').click();
    await said('The browser saves the file as hatha-beginner.sheet.yaml.');
    expect(asked.slice(before)).toEqual([]);
    expect(asked.filter((one) => !/^GET \/((assets\/)?[\w.-]+)?$/.test(one))).toEqual([]);
  });

  it('says when its code cannot be loaded, and tries again', async () => {
    await page.route(/\/assets\/parcel-/, (route) => route.abort());
    await page.goto(`${secureStudio()}/${HATHA}`);
    await button('Share').click();
    await said('Studio could not prepare the link and the file.');
    await page.unroute(/\/assets\/parcel-/);
    await button('Retry').click();
    await isReady();
    expect(await messages()).toBe(0);
  });
});

it.each([{ viewport: PHONE, below: 100 }, { viewport: { width: 1280, height: 800 }, below: 0 }])('almost all that goes along is seen without scrolling at $viewport.width px', async ({ viewport, below }) => {
  await page.setViewportSize(viewport);
  await withShareDialog('used');
  await addSheet(MONDAY);
  await share('#/sheet/monday');
  const body = dialog().locator('.dialog-body');
  expect(await body.evaluate((one) => one.scrollHeight - one.clientHeight)).toBeLessThanOrEqual(below);
});

describe('a link', () => {
  it('that was copied opens for somebody who has nothing of ours, as the same sheet, and stores nothing there', async () => {
    await allowClipboard();
    await addSheet(MONDAY);
    await share('#/sheet/monday');
    const link = await copied();
    expect(link.startsWith(`${secureStudio()}/#/i/1.`)).toBe(true);
    const { text, stored } = await readElsewhere(link);
    expect(text).toContain('name: Monday\n');
    expect(text).toContain('Anna has a bad knee');
    expect(stored).toBe(0);
  });

  it('without notes has none, and nobody is told any more that the other one was copied', async () => {
    await allowClipboard();
    await addSheet(MONDAY);
    await share('#/sheet/monday');
    await copied();
    await page.getByRole('checkbox', { name: 'Include notes' }).uncheck();
    await dialog().getByText('2 asanas, 2 of them not in the Library, no notes', { exact: true }).waitFor();
    expect(await messages()).toBe(0);
    const { text } = await readElsewhere(await copied());
    expect(text).toContain('name: Monday\n');
    expect(text).not.toContain('Anna');
    expect((await store.read('sheet', 'monday'))?.text).toContain('Anna has a bad knee');
  });

  it('goes to the share dialog of the device, with the name of the sheet', async () => {
    await withShareDialog('used');
    await share();
    await button('Send link').click();
    expect(await given()).toEqual({ title: 'Hatha Beginner Flow', url: expect.stringContaining('/#/i/1.') as string });
    expect(await messages()).toBe(0);
  });

  it('that somebody did not send after all is no error', async () => {
    await withShareDialog('AbortError');
    await share();
    await button('Send link').click();
    await given();
    await page.waitForTimeout(100);
    expect(await messages()).toBe(0);
    expect(await field().count()).toBe(0);
  });

  it('that the device refuses stays there to be copied by hand', async () => {
    await withShareDialog('NotAllowedError');
    await share();
    await button('Send link').click();
    await said('The link was not sent. You can copy it below. The browser says: Permission denied');
    const { url } = await given();
    expect(await field().inputValue()).toBe(url);
    await field().focus();
    expect(await field().evaluate((one) => {
      const { value, selectionStart, selectionEnd } = one as HTMLInputElement;
      return value.slice(selectionStart ?? 0, selectionEnd ?? 0);
    })).toBe(url);
  });

  it('that the browser does not copy stays there too', async () => {
    const devTools = await context.newCDPSession(page);
    await devTools.send('Browser.setPermission', { permission: { name: 'clipboard-write' }, setting: 'denied', origin: secureStudio() });
    await share();
    await button('Copy link').click();
    await said('The link was not copied. You can copy it by hand below.');
    expect(await field().inputValue()).toContain('/#/i/1.');
  });

  it('is there from the start where the browser can neither send nor copy', async () => {
    await page.addInitScript(() => { Reflect.deleteProperty(Navigator.prototype, 'clipboard'); });
    await share();
    expect(await commands()).toEqual(['Download file']);
    expect(await field().inputValue()).toContain('/#/i/1.');
  });
});

/** Prints the file with the CLI, and gives the names of the pages. */
const printWithCli = async (save: (path: string) => Promise<void>): Promise<string[]> => {
  const folder = await mkdtemp(join(tmpdir(), 'studio-share-'));
  try {
    const file = join(folder, 'shared.sheet.yaml');
    await save(file);
    const command = ['tsx', '--conditions=asanakit-source', 'packages/cli/src/bin.ts', 'sheet', '--spec', file, '--out', join(folder, 'page.svg')];
    await promisify(execFile)('npx', command, { cwd: REPO });
    return (await readdir(folder)).filter((name) => name.endsWith('.svg'));
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
};

describe('a file', () => {
  it('is all there is for a sheet that is too large for a link, the dialog says why, and the CLI prints it', async () => {
    await addSheet(sheetOfOwn(40).text);
    await share('#/sheet/large');
    await said('This sheet is too large for a link. Use the file instead.');
    expect(await commands()).toEqual(['Download file']);
    expect(await field().count()).toBe(0);
    const [download] = await Promise.all([page.waitForEvent('download'), button('Download file').click()]);
    expect(download.suggestedFilename()).toBe('large.sheet.yaml');
    expect((await printWithCli((path) => download.saveAs(path))).length).toBeGreaterThan(0);
  });

  it('goes to the share dialog of the device as plain text, because a browser refuses a .yaml there', async () => {
    await withShareDialog('used');
    await share();
    await button('Send file').click();
    expect((await given()).files).toEqual([
      { name: 'hatha-beginner.sheet.yaml.txt', type: 'text/plain', text: expect.stringContaining('name: Hatha Beginner Flow') as string },
    ]);
  });

  it('of a collection goes there in the same way, with everything that is in it', async () => {
    await withShareDialog('used');
    await addSheet(MONDAY);
    await store.change([
      { do: 'add', ...mine(poseText('palm-k7q2m', 'My palm')) },
      { do: 'add', ...mine(collectionText('course', 'Course', ['sheet monday', 'pose palm-k7q2m'])) },
    ]);
    await share('#/collection/course');
    expect(await commands()).toEqual(['Send file', 'Download file']);
    await button('Send file').click();
    const { files: [file] = [], url } = await given();
    expect([file?.name, file?.type, url]).toEqual(['Course.asanakit.yaml.txt', 'text/plain', undefined]);
    expect(await readSeveral(file?.text ?? '')).toMatchObject({
      documents: [{ kind: 'collection', id: 'course' }, { kind: 'sheet', id: 'monday' }, { kind: 'pose', id: 'palm-k7q2m' }], problems: [],
    });
    expect(await messages()).toBe(0);
  });

  it('that the device refuses can be downloaded', async () => {
    await withShareDialog('NotAllowedError');
    await share();
    await button('Send file').click();
    await said('The file was not sent. Use Download file.');
    expect(await button('Download file').isVisible()).toBe(true);
  });
});

it('an asana is shared in the same dialog', async () => {
  await allowClipboard();
  await store.change([{ do: 'add', ...mine(poseText('tree-k7q2m', 'My tree').replace('name:', 'cues: [Breathe]\nname:')) }]);
  await share('#/asana/tree-k7q2m');
  await dialog().getByText('The whole asana is inside the link.').waitFor();
  expect(await dialog().locator('.share-rows > div').allTextContents()).toEqual(['Also written in itcues', 'Name of the filetree-k7q2m.pose.yaml']);
  expect(await page.getByRole('checkbox').count()).toBe(0);
  expect((await readElsewhere(await copied())).text).toContain('name: My tree\n');
});
