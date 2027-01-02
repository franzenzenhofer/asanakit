/** A teacher in front of the Studio, on a phone or a laptop: whatever is done here, somebody does with a finger or a mouse and by the words on the screen. */
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import type { Browser, BrowserContext, CDPSession, Locator, Page } from 'playwright';
import { expect } from 'vitest';
import type { PartId } from '../../src/engine/drag.js';
import { isWebKit } from '../browser/engine.js';
import { watchPolicy } from '../browser/policy.js';
import { secureStudio } from '../browser/studio.js';

export const DEVICES = ['phone', 'laptop'] as const;

type Device = (typeof DEVICES)[number];

const SCREENS = {
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  laptop: { viewport: { width: 1280, height: 800 } },
} as const satisfies Record<Device, unknown>;

/** Every main step leaves its picture here, for whoever wants to look at the way. */
const PICTURES = fileURLToPath(new URL('../../../../out/scenarios/', import.meta.url));

interface Point {
  readonly x: number;
  readonly y: number;
}

export interface SavedFile {
  readonly name: string;
  readonly path: string;
  readonly bytes: Buffer;
}

type Role = Parameters<Page['getByRole']>[0];

const pull = (session: CDPSession, type: 'touchStart' | 'touchMove' | 'touchEnd', at?: Point): Promise<unknown> =>
  session.send('Input.dispatchTouchEvent', { type, touchPoints: at === undefined ? [] : [at] });

/** WebKit lets no test read the clipboard, so what the page has really put there is kept beside it. */
const rememberCopies = (): void => {
  const write = navigator.clipboard.writeText.bind(navigator.clipboard);
  navigator.clipboard.writeText = async (text) => {
    await write(text);
    Object.assign(window, { copied: text });
  };
};

/**
 * WebKit on a Mac says that it can have a home screen, WebKit on Linux does not. Here the Studio is on it everywhere, so no invitation to put
 * it there stands in the way. What a tab says about it is in `first-object.browser.test.ts`.
 */
const openFromHomeScreen = (): void => { Object.defineProperty(navigator, 'standalone', { value: true }); };

const prepare = async (context: BrowserContext): Promise<void> => {
  if (!isWebKit) return context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await context.addInitScript(rememberCopies);
  await context.addInitScript(openFromHomeScreen);
};

export class Teacher {
  /** How often a finger or the mouse went down so far. */
  taps = 0;

  private readonly assertPolicy: () => void;

  private constructor(readonly page: Page, private readonly context: BrowserContext, private readonly device: Device, private readonly scenario: string) {
    this.assertPolicy = watchPolicy(context);
  }

  /** With a device of their own, which has never seen the Studio. */
  static async with(browser: Browser, device: Device, scenario: string): Promise<Teacher> {
    const context = await browser.newContext(SCREENS[device]);
    await prepare(context);
    const page = await context.newPage();
    page.setDefaultTimeout(10_000);
    // No headless browser has a print dialog, so what is asked of it is counted.
    await page.addInitScript(() => {
      Object.assign(window, { printed: 0, print: () => { (window as unknown as { printed: number }).printed += 1; } });
    });
    return new Teacher(page, context, device, scenario);
  }

  async leave(): Promise<void> {
    await this.context.close();
    this.assertPolicy();
  }

  get isOnPhone(): boolean {
    return this.device === 'phone';
  }

  async open(address = ''): Promise<void> {
    await this.page.goto(address.startsWith('http') ? address : `${secureStudio()}/${address}`);
  }

  /** What is found by its role and its words. In a dialog, when one is open: everything else is out of reach then. */
  async find(role: Role, name: string | RegExp): Promise<Locator> {
    const place = await this.page.getByRole('dialog').count() > 0 ? this.page.getByRole('dialog') : this.page;
    return typeof name === 'string' ? place.getByRole(role, { name, exact: true }) : place.getByRole(role, { name });
  }

  tap(what: Locator): Promise<void> {
    this.taps += 1;
    return this.isOnPhone ? what.tap() : what.click();
  }

  async press(name: string | RegExp, role: Role = 'button'): Promise<void> {
    await this.tap(await this.find(role, name));
  }

  /** A phone shows no navigation while a sheet is changed. There Back comes first. */
  async goTo(place: 'Library' | 'My work'): Promise<void> {
    await this.page.getByRole('heading', { level: 1 }).waitFor();
    if (!await this.page.getByRole('navigation').isVisible()) await this.press('Back');
    await this.press(place, 'link');
  }

  async write(label: string, text: string): Promise<void> {
    await this.page.getByLabel(label, { exact: true }).fill(text);
  }

  async choose(label: string, option: string): Promise<void> {
    await this.page.getByRole('combobox', { name: label, exact: true }).selectOption({ label: option });
  }

  /** One of a few values that are all in view. The words of a choice are what a finger meets. */
  async pick(group: string, option: string): Promise<void> {
    await this.tap(this.page.getByRole('radiogroup', { name: group }).getByText(option, { exact: true }));
  }

  async sees(title: string | RegExp): Promise<void> {
    await this.page.getByRole('heading', { level: 1, name: title, ...(typeof title === 'string' ? { exact: true } : {}) }).waitFor();
  }

  async reads(text: string | RegExp): Promise<void> {
    await this.page.getByText(text).filter({ visible: true }).first().waitFor();
  }

  /** A row of the sheet that is changed, by the name of its asana. */
  async openStep(name: RegExp): Promise<void> {
    await this.tap(this.page.getByRole('group', { name: 'Sections' }).getByRole('button', { name }).first());
  }

  async search(words: string): Promise<void> {
    await (await this.find('searchbox', /^Search /)).fill(words);
  }

  /** Puts asanas into the sheet that is changed: through a dialog on a phone, and beside the list on a laptop. */
  async addAsanas(...names: readonly string[]): Promise<void> {
    if (this.isOnPhone) await this.press('Add asanas');
    for (const name of names) {
      await this.search(name);
      await this.press(`Add ${name}`);
      await this.page.getByRole('status').filter({ hasText: `${name} is in ` }).waitFor({ state: 'attached' });
    }
    if (this.isOnPhone) await this.press('Done');
    await this.page.locator('dialog').waitFor({ state: 'detached' });
  }

  /** Takes a dot of the figure and pulls it by so many pixels. */
  async pullDot(part: PartId, { x, y }: Point): Promise<void> {
    this.taps += 1;
    const box = await this.page.locator(`.pull-dot[data-part=${part}] .pull-mark`).boundingBox();
    if (box === null) throw new Error(`no dot for ${part}`);
    const from = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const to = { x: from.x + x, y: from.y + y };
    // Only Chromium can be given a finger that moves. In WebKit the mouse pulls on the phone too.
    await (this.isOnPhone && !isWebKit ? this.pullWithFinger(from, to) : this.pullWithMouse(from, to));
  }

  private async pullWithFinger(from: Point, to: Point): Promise<void> {
    const touch = await this.context.newCDPSession(this.page);
    await pull(touch, 'touchStart', from);
    for (let step = 1; step <= 20; step += 1) {
      await pull(touch, 'touchMove', { x: from.x + ((to.x - from.x) * step) / 20, y: from.y + ((to.y - from.y) * step) / 20 });
      await this.page.evaluate(() => new Promise((done) => { requestAnimationFrame(done); }));
    }
    await pull(touch, 'touchEnd');
  }

  private async pullWithMouse(from: Point, to: Point): Promise<void> {
    await this.page.mouse.move(from.x, from.y);
    await this.page.mouse.down();
    await this.page.mouse.move(to.x, to.y, { steps: 20 });
    await this.page.mouse.up();
  }

  /** The file that this command gives, as the browser has saved it. */
  async save(command: string): Promise<SavedFile> {
    const [download] = await Promise.all([this.page.waitForEvent('download'), this.press(command)]);
    const path = await download.path();
    // WebKit of Playwright writes an underscore for every space of a name.
    const name = download.suggestedFilename();
    return { name: isWebKit ? name.replaceAll('_', ' ') : name, path, bytes: await readFile(path) };
  }

  async printed(): Promise<number> {
    return this.page.evaluate(() => (window as unknown as { printed: number }).printed);
  }

  /** The link that Copy link has put on the clipboard. */
  async copied(): Promise<string> {
    await this.reads('The link is copied.');
    return this.page.evaluate((isKept) => (isKept ? (window as unknown as { copied: string }).copied : navigator.clipboard.readText()), isWebKit);
  }

  /** What the pages of a sheet say, or its list on a phone. R and L come with the figures, so it asks until nothing is added any more. */
  async figuresOf(title: string): Promise<string> {
    await this.sees(title);
    const figures = this.page.locator(this.isOnPhone ? '.reading-list' : '.desk');
    await figures.locator('svg').first().waitFor();
    let [before, words] = ['', ''];
    await expect.poll(async () => {
      [before, words] = [words, (await figures.innerText()).replace(/\s+/g, ' ')];
      return words !== '' && words === before;
    }, { interval: 700 }).toBe(true);
    return words;
  }

  /** Nothing may be wider than the screen, at any step of a way. */
  async picture(name: string): Promise<void> {
    await this.page.evaluate(() => document.fonts.ready);
    await this.page.waitForTimeout(400);
    await this.page.screenshot({ path: `${PICTURES}${this.scenario}-${name}-${this.device}.png` });
    expect(await this.page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${name} is too wide`).toBe(0);
  }
}
