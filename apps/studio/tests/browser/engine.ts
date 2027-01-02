/**
 * The browser of a run. Chromium goes through every test. WebKit, the engine of every browser on an iPhone, goes through those that are
 * listed in `vitest.browser.config.ts`: the others ask Chromium for things that no other engine can be asked for.
 */
import { type Browser, webkit } from 'playwright';
import { launch as launchChromium } from './chromium.js';

type Launch = (args?: readonly string[]) => Promise<Browser>;

/** The switches of a command line are Chromium's own. */
const LAUNCH: Readonly<Record<string, Launch>> = { chromium: launchChromium, webkit: () => webkit.launch() };

const name = process.env['BROWSER_ENGINE'] ?? 'chromium';

export const isWebKit = name === 'webkit';

export const launch: Launch = (args) => {
  const start = LAUNCH[name];
  if (start === undefined) throw new Error(`BROWSER_ENGINE is "${name}", and the tests know ${Object.keys(LAUNCH).join(' and ')}.`);
  return start(args);
};
