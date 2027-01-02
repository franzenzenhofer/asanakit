import { chromium, type Browser, type BrowserContext } from 'playwright';

/** A name that leads to this machine, but is not "localhost": the browser trusts it as little as any address without https. */
export const FOREIGN_HOST = 'studio.test';

const OPTIONS = { args: [`--host-resolver-rules=MAP ${FOREIGN_HOST} 127.0.0.1`] };

export const launch = (args: readonly string[] = []): Promise<Browser> => chromium.launch({ args: [...OPTIONS.args, ...args] });

/** A browser that can draw no 3D, as on a device whose graphics are locked or broken. */
export const launchWithout3d = (): Promise<Browser> => chromium.launch({ args: [...OPTIONS.args, '--disable-3d-apis'] });

/** A browser that keeps its data in this folder, so that it can be closed and started again. */
export const launchWithProfile = (folder: string): Promise<BrowserContext> => chromium.launchPersistentContext(folder, OPTIONS);
