import type { Browser, BrowserContext, CDPSession, Locator, Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { launch, launchWithout3d } from '../../../tests/browser/chromium.js';
import { openTab } from '../../../tests/browser/store-tab.js';
import { secureStudio } from '../../../tests/browser/studio.js';
import { poseText } from '../../../tests/store-documents.js';
import { libraryPose } from '../../engine/library.js';
import { figurePicture } from '../../engine/render.js';

/** Low enough that the page of an asana has to scroll. */
const PHONE = { width: 390, height: 664 };
const LAPTOP = { width: 1280, height: 800 };
const WARRIOR = '#/asana/virabhadrasana-b';
/** Only three.js has this word. */
const THREE = 'WebGLRenderer';

let browser: Browser;
let context: BrowserContext;
let page: Page;
let troubles: string[];

const newPage = async (from: Browser): Promise<void> => {
  context = await from.newContext({ viewport: PHONE, hasTouch: true });
  page = await context.newPage();
  troubles = [];
  page.on('pageerror', (error) => troubles.push(String(error)));
  page.on('console', (message) => {
    if (/too many active webgl/i.test(message.text())) troubles.push(message.text());
  });
};

beforeAll(async () => {
  browser = await launch();
});

afterAll(() => browser.close());

beforeEach(() => newPage(browser));

afterEach(async () => {
  await context.close();
  expect(troubles).toEqual([]);
});

const open = async (address: string = WARRIOR): Promise<void> => {
  await page.goto(`${secureStudio()}/${address}`);
  await drawing().waitFor();
};

const drawing = (): Locator => page.locator('.figure-stage .figure-drawing > svg');
const canvas = (): Locator => page.locator('.figure-stage canvas');
const turner = (): Locator => page.getByRole('slider', { name: 'Turn the figure with the arrow keys' });
/** On when it was off, and off when it was on. */
const switch3d = (): Locator => page.getByRole('button', { name: '3D', exact: true });
const isOn = (): Promise<string | null> => switch3d().getAttribute('aria-pressed');
const angles = (): Locator => page.getByRole('radiogroup', { name: 'Seen from' });
const chosen = (group: string): Promise<string | null> =>
  page.getByRole('radiogroup', { name: group }).locator('label:has(:checked)').textContent();

const show3d = async (): Promise<void> => {
  await switch3d().click();
  await canvas().waitFor();
};

const seenFrom = async (): Promise<string> => String(await turner().getAttribute('aria-valuetext'));

/** What is on the canvas, once the frame after a change is drawn. */
const pictureIn3d = async (): Promise<string> => {
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  // An angle that was tapped can have moved the page.
  await canvas().evaluate((one) => one.scrollIntoView({ block: 'center' }));
  const { x = 0, y = 0, width = 0, height = 0 } = await canvas().boundingBox() ?? {};
  // The canvas is a little wider than a phone, and a picture of more than the window shows another part of the page.
  const left = Math.max(0, x);
  const clip = { x: left, y, width: Math.min(x + width, page.viewportSize()?.width ?? 0) - left, height };
  return (await page.screenshot({ clip })).toString('base64');
};

const middleOfFigure = async (): Promise<{ x: number; y: number }> => {
  const box = await canvas().boundingBox();
  if (box === null) throw new Error('no figure');
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

/** One finger goes down in the middle of the figure, along these steps, and up. The browser decides what it means, as on a phone. */
const swipe = async (steps: readonly (readonly [x: number, y: number])[]): Promise<void> => {
  const devTools: CDPSession = await context.newCDPSession(page);
  let { x, y } = await middleOfFigure();
  await devTools.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (const [dx, dy] of steps) {
    [x, y] = [x + dx, y + dy];
    await devTools.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] });
  }
  await devTools.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
};

const times = <Item>(count: number, item: Item): Item[] => Array.from({ length: count }, () => item);

const scrolled = (): Promise<number> => page.evaluate(() => scrollY);

const linesOf = (svg: string): string[] => [...svg.matchAll(/ d="([^"]+)"/g)].map(([, line]) => String(line));

describe('three.js', () => {
  it('is loaded when 3D is tapped, and not before', async () => {
    const scripts: Promise<{ readonly url: string; readonly text: string }>[] = [];
    page.on('response', (response) => {
      if (response.url().endsWith('.js')) scripts.push(response.text().then((text) => ({ url: response.url(), text })));
    });
    const withThree = async (): Promise<string[]> => (await Promise.all(scripts)).filter(({ text }) => text.includes(THREE)).map(({ url }) => url);
    await open();
    await page.waitForLoadState('networkidle');
    expect((await Promise.all(scripts)).length).toBeGreaterThan(0);
    expect(await withThree()).toEqual([]);
    await show3d();
    expect(await withThree()).toHaveLength(1);
  });

  it('is on its way: the drawing stays, and the page says what it waits for', async () => {
    await open();
    let send = (): void => undefined;
    const isAsked = new Promise<void>((resolve) => {
      void page.route('**/*.js', async (route) => {
        resolve();
        await new Promise<void>((go) => { send = go; });
        await route.continue();
      });
    });
    await switch3d().click();
    await isAsked;
    await page.getByRole('status').getByText('Loading 3D').waitFor();
    expect(await page.locator('.asana-stage').getAttribute('aria-busy')).toBe('true');
    expect(await drawing().count()).toBe(1);
    send();
    await canvas().waitFor();
    await page.getByRole('status').getByText('Drag sideways to turn').waitFor();
    expect(await drawing().count()).toBe(0);
    expect(await page.locator('.asana-stage').getAttribute('aria-busy')).toBe('false');
  });

  it('that does not arrive leaves the drawing, says so, and arrives with Retry', async () => {
    await open();
    await context.setOffline(true);
    await switch3d().click();
    await page.getByRole('alert').getByText('The 3D view could not be loaded. Check the connection and try again.').waitFor();
    expect(await isOn()).toBe('false');
    await drawing().waitFor();
    await context.setOffline(false);
    await page.getByRole('button', { name: 'Retry' }).click();
    await canvas().waitFor();
    expect(await page.locator('.message').count()).toBe(0);
  });
});

describe('one camera', () => {
  it('is turned by a finger, and the drawing in 2D is seen from there', async () => {
    await open();
    await show3d();
    expect(await seenFrom()).toBe('Front view, right side. Turned 0 degrees.');
    const front = await pictureIn3d();
    await swipe(times(10, [-5, 0]));
    expect(await chosen('Seen from')).toBe('As turned');
    expect(await pictureIn3d()).not.toBe(front);
    const azimuth = Number(await turner().getAttribute('aria-valuenow'));
    expect(azimuth).toBeGreaterThan(20);
    expect(await page.getByRole('button', { name: /^Back view/ }).getAttribute('aria-disabled')).toBe('true');
    const words = await seenFrom();

    await switch3d().click();
    await drawing().waitFor();
    expect(await chosen('Seen from')).toBe('As turned');
    expect(words).toBe(`${await page.locator('.figure-stage').getAttribute('aria-label')} Turned ${azimuth} degrees.`);
    const { width = 0, height = 0 } = await page.locator('.figure-stage .figure-drawing').boundingBox() ?? {};
    const warrior = libraryPose('virabhadrasana-b');
    if (warrior === undefined) throw new Error('no Warrior II');
    const expected = figurePicture({ ...warrior, style: 'stick', camera: { azimuth } }, { width, height }, { fills: 'middle' });
    expect(linesOf(await page.locator('.figure-stage .figure-drawing').innerHTML())).toEqual(linesOf(expected.svg));

    await show3d();
    expect(await seenFrom()).toBe(words);
  });

  it('is turned by the angles, and the way back to the turned one stays', async () => {
    await open();
    await show3d();
    const front = await pictureIn3d();
    await swipe(times(10, [-5, 0]));
    const finger = await pictureIn3d();
    await angles().getByText('Top', { exact: true }).click();
    expect(await seenFrom()).toBe('View from above, right side. Turned 0 degrees, from 90 degrees above.');
    expect([front, finger]).not.toContain(await pictureIn3d());
    await angles().getByText('Front', { exact: true }).click();
    expect(await pictureIn3d()).toBe(front);
    // An angle is kept in whole degrees, and a finger can stop between two. So this picture is compared with itself.
    await angles().getByText('As turned', { exact: true }).click();
    const turned = await pictureIn3d();
    expect(await seenFrom()).toMatch(/Turned [678]\d degrees\.$/);
    await angles().getByText('Back', { exact: true }).click();
    await angles().getByText('As turned', { exact: true }).click();
    expect(await pictureIn3d()).toBe(turned);
  });

  it('says where it is within the range of its slider, also when the file counts around the other way', async () => {
    const { store } = await openTab(context);
    await store.change([{ do: 'add', text: `${poseText('tree', 'Tree')}camera: { azimuth: 270 }\n`, origin: 'made-here' }]);
    await open('#/asana/tree');
    await show3d();
    const range = await Promise.all(['min', 'now', 'max'].map((name) => turner().getAttribute(`aria-value${name}`)));
    expect(range).toEqual(['-180', '-90', '180']);
    expect(await seenFrom()).toMatch(/Turned 90 degrees\.$/);
  });

  it('is turned by the keys, which do not scroll the page', async () => {
    await open();
    await switch3d().focus();
    await page.keyboard.press('Enter');
    await canvas().waitFor();
    for (const key of times(3, 'Shift+Tab')) await page.keyboard.press(key);
    await turner().and(page.locator(':focus')).waitFor();
    for (const key of times(3, 'ArrowRight')) await page.keyboard.press(key);
    expect(await seenFrom()).toBe('View from the front left, right side. Turned 45 degrees.');
    await page.keyboard.press('ArrowDown');
    expect(await seenFrom()).toBe('View from the front left, right side. Turned 45 degrees, from 15 degrees below.');
    expect(await scrolled()).toBe(0);
  });
});

describe('a finger on the figure', () => {
  it('that goes up scrolls the page and turns nothing', async () => {
    await open();
    await show3d();
    await swipe(times(12, [0, -10]));
    await expect.poll(scrolled).toBeGreaterThan(50);
    expect(await seenFrom()).toBe('Front view, right side. Turned 0 degrees.');
  });

  it('that has started sideways turns it up and down too, and the page stays', async () => {
    await open();
    await show3d();
    await swipe([...times(6, [-6, 0] as const), ...times(6, [0, 6] as const)]);
    expect(await seenFrom()).toMatch(/Turned \d+ degrees, from \d+ degrees above\.$/);
    expect(await scrolled()).toBe(0);
  });

  it('is not needed on a laptop: the mouse turns it, and the wheel scrolls the page', async () => {
    await page.setViewportSize({ ...LAPTOP, height: 500 });
    await open();
    await show3d();
    // The window is lower than the figure with its choices, and the tap on 3D has scrolled the page down to them.
    await canvas().evaluate((figure) => figure.scrollIntoView({ block: 'center' }));
    const before = await middleOfFigure();
    await page.mouse.move(before.x, before.y);
    const start = await scrolled();
    await page.mouse.wheel(0, 100);
    // To its end: the browser scrolls by and by, and the figure goes along.
    await expect.poll(scrolled).toBe(start + 100);
    expect(await seenFrom()).toBe('Front view, right side. Turned 0 degrees.');
    const { x, y } = await middleOfFigure();
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x - 80, y + 40, { steps: 5 });
    await page.mouse.up();
    await expect.poll(seenFrom).toMatch(/Turned \d+ degrees, from \d+ degrees above\.$/);
  });
});

describe('the place of the figure', () => {
  it.each([PHONE, LAPTOP])('has the same size in 2D and 3D, and room for every finger, at $width px', async (size) => {
    await page.setViewportSize(size);
    await open();
    const place = page.locator('.figure-stage');
    const before = await place.boundingBox();
    const row = await page.locator('.asana-looks').boundingBox();
    await show3d();
    expect(await place.boundingBox()).toEqual(before);
    expect(await page.locator('.asana-looks').boundingBox()).toEqual(row);
    const sizes = await page.getByRole('main').locator('button, label, [role=slider]').evaluateAll((all) =>
      all.map((one) => one.getBoundingClientRect()).flatMap(({ width, height }) => [width, height]));
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  });

  it('has the paper of the page around the figure', async () => {
    await open();
    await show3d();
    const corner = await page.evaluate(async (png) => {
      const picture = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob());
      const copy = new OffscreenCanvas(1, 1).getContext('2d');
      copy?.drawImage(picture, 0, 0);
      return [...copy?.getImageData(0, 0, 1, 1).data ?? []];
    }, await pictureIn3d());
    expect(corner).toEqual([0xfa, 0xfa, 0xf9, 0xff]);
  });

  it('shows what another tab makes of the asana, from the same angle', async () => {
    const { store } = await openTab(context);
    const [mine] = await store.change([{ do: 'add', text: poseText('mine', 'Mine'), origin: 'made-here' }]);
    await open('#/asana/mine');
    await show3d();
    await turner().press('ArrowRight');
    const before = await pictureIn3d();
    await store.change([{ do: 'replace', was: mine, text: poseText('mine', 'Mine', 90), origin: 'made-here' }]);
    await expect.poll(pictureIn3d).not.toBe(before);
    expect(await seenFrom()).toContain('Turned 15 degrees.');
  });
});

describe('the graphics of the device', () => {
  /** Whether the memory of the 3D view that is shown now has been given back, asked later. */
  const watchMemory = async (): Promise<() => Promise<boolean>> => {
    const memory = await canvas().evaluateHandle((element) => (element as HTMLCanvasElement).getContext('webgl2') as WebGL2RenderingContext);
    expect(await memory.evaluate((given) => given.isContextLost())).toBe(false);
    return () => memory.evaluate((given) => given.isContextLost());
  };

  it('get their memory back when 3D is turned off, and when the page is left', async () => {
    await open();
    await show3d();
    const isFreeAfterSwitch = await watchMemory();
    await switch3d().click();
    await drawing().waitFor();
    await expect.poll(isFreeAfterSwitch).toBe(true);
    await show3d();
    const isFreeAfterLeaving = await watchMemory();
    await page.getByRole('link', { name: 'asanakit' }).click();
    await page.getByRole('heading', { level: 1, name: 'Home' }).waitFor();
    await expect.poll(isFreeAfterLeaving).toBe(true);
  });

  it('are not used up by going to and fro', async () => {
    await open();
    // A browser keeps 16 of them and then takes the oldest away, with a warning.
    for (let round = 0; round < 20; round += 1) {
      await show3d();
      await switch3d().click();
      await drawing().waitFor();
    }
    await show3d();
  });

  it('can be taken away: the page says so, keeps the angle, and goes on with Retry', async () => {
    await open();
    await show3d();
    await angles().getByText('Back', { exact: true }).click();
    const back = await pictureIn3d();
    await canvas().evaluate((element) => (element as HTMLCanvasElement).getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext());
    await page.getByRole('alert').getByText('The 3D view stopped, because this device needed its memory. Your angle is kept.').waitFor();
    await drawing().waitFor();
    expect(await chosen('Seen from')).toBe('Back');
    await page.getByRole('button', { name: 'Retry' }).click();
    await canvas().waitFor();
    expect(await pictureIn3d()).toBe(back);
  });

  it('can be missing: the page says so, and the drawing can be used', async () => {
    const without3d = await launchWithout3d();
    try {
      await context.close();
      await newPage(without3d);
      await open();
      await switch3d().click();
      await page.getByRole('alert').getByText('This browser cannot show the 3D view at the moment.').waitFor();
      expect(await isOn()).toBe('false');
      await drawing().waitFor();
      await angles().getByText('Top', { exact: true }).click();
      expect(await page.locator('.figure-stage').getAttribute('aria-label')).toBe('View from above, right side.');
    } finally {
      await without3d.close();
    }
  });
});
