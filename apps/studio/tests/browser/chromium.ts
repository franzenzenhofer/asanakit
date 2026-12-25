import { chromium, type Browser, type BrowserContext } from 'playwright';

/** A name that leads to this machine, but is not "localhost": the browser trusts it as little as any address without https. */
export const FOREIGN_HOST = 'studio.test';

const OPTIONS = { args: [`--host-resolver-rules=MAP ${FOREIGN_HOST} 127.0.0.1`] };

export const launch = (): Promise<Browser> => chromium.launch(OPTIONS);

/** A browser that keeps its data in this folder, so that it can be closed and started again. */
export const launchWithProfile = (folder: string): Promise<BrowserContext> => chromium.launchPersistentContext(folder, OPTIONS);
