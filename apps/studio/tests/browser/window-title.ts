import type { Page } from 'playwright';
import { expect } from 'vitest';

/** A screen says its own title a moment after the address and after what it draws, so whoever reads it once may be too early. */
export const titleIs = (page: Page, name: string): Promise<void> => expect.poll(() => page.title()).toBe(`${name} - asanakit Studio`);
