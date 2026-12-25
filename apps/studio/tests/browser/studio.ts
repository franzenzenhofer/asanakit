import type { Page } from 'playwright';
import { inject } from 'vitest';
import { FOREIGN_HOST } from './chromium.js';

declare module 'vitest' {
  interface ProvidedContext {
    /** Where `setup.ts` serves the new Studio. */
    port: number;
  }
}

/** Empties the storage from outside, as when somebody deletes the data of this site while the Studio is open. */
export const clearStorage = async (page: Page): Promise<void> => {
  const devTools = await page.context().newCDPSession(page);
  await devTools.send('Storage.clearDataForOrigin', { origin: new URL(page.url()).origin, storageTypes: 'indexeddb' });
};

/** The address of the Studio, as a browser may trust it. */
export const secureStudio = (): string => `http://127.0.0.1:${inject('port')}`;

export const insecureStudio = (): string => `http://${FOREIGN_HOST}:${inject('port')}`;

/**
 * Sets how much the browser lets the Studio store, in bytes. It must be called before the page uses its storage: Chromium
 * goes on for a while with the room it has found once.
 */
export const limitStorage = async (page: Page, quotaSize: number): Promise<void> => {
  const devTools = await page.context().newCDPSession(page);
  await devTools.send('Storage.overrideQuotaForOrigin', { origin: new URL(page.url()).origin, quotaSize });
};
