/** Every test goes through the Studio under the policy of the live site, and fails when the browser had to stop something. */
import type { BrowserContext } from 'playwright';
import { expect } from 'vitest';
import { isWebKit } from './engine.js';

/**
 * The camera of Playwright puts a style of its own into the page. Chromium lets it, WebKit refuses it. Chromium goes the same ways, so a style
 * of ours that the policy stops is found there.
 */
const isOfCamera = (words: string): boolean => isWebKit && words.startsWith('Refused to apply a stylesheet');

/** Call it before the first page is open. What it gives back says whether everything was allowed. */
export const watchPolicy = (context: BrowserContext): (() => void) => {
  const stopped: string[] = [];
  context.on('console', (message) => { if (message.text().includes('Content Security Policy') && !isOfCamera(message.text())) stopped.push(message.text()); });
  return () => expect(stopped, 'what the policy of public/_headers stopped').toEqual([]);
};
