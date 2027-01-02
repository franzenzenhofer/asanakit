/** Every test goes through the Studio under the policy of the live site, and fails when the browser had to stop something. */
import type { BrowserContext } from 'playwright';
import { expect } from 'vitest';
import { isWebKit } from './engine.js';

/**
 * The camera of Playwright puts a style of its own into the page, and WebKit refuses it with the same words as one of ours. So these words do
 * not count there, and `nameOurStyles` tells of ours.
 */
const mayBeOfCamera = (words: string): boolean => isWebKit && words.startsWith('Refused to apply a stylesheet');

/** Runs in the page. A refused style of ours names its element. That of the camera has left the page by then, and only the document is named. */
const nameOurStyles = (): void => document.addEventListener('securitypolicyviolation', ({ effectiveDirective, target }) => {
  if (!effectiveDirective.startsWith('style-src') || !(target instanceof Element)) return;
  console.error(`Content Security Policy, ${effectiveDirective}: ${target.outerHTML.slice(0, 200)}`);
});

/** Call it before the first page is open. What it gives back says whether everything was allowed. */
export const watchPolicy = async (context: BrowserContext): Promise<() => void> => {
  const stopped: string[] = [];
  context.on('console', (message) => { if (message.text().includes('Content Security Policy') && !mayBeOfCamera(message.text())) stopped.push(message.text()); });
  await context.addInitScript(nameOurStyles);
  return () => expect(stopped, 'what the policy of public/_headers stopped').toEqual([]);
};
