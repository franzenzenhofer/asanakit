import { expect, it } from 'vitest';
import { withLibrary } from './with-library.js';

it('gives what was loaded, and says what is missing when nothing came', async () => {
  expect(await withLibrary(() => Promise.resolve(7))).toBe(7);
  await expect(withLibrary(() => Promise.reject(new TypeError('no network')))).rejects.toMatchObject({ fault: { code: 'library-failed', reason: 'TypeError: no network' } });
});
