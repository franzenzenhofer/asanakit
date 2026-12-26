import { expect, it } from 'vitest';
import { addOpenWork, saveOpenWork } from './open-work.js';

it('stores everything that is open, and one failure counts for all', async () => {
  const sheet = new AbortController();
  const asana = new AbortController();
  const calls: string[] = [];
  addOpenWork(() => { calls.push('sheet'); return Promise.resolve({ saving: 'saved' }); }, sheet.signal);
  expect(await saveOpenWork()).toBe(true);
  addOpenWork(() => { calls.push('asana'); return Promise.resolve({ saving: 'failed' }); }, asana.signal);
  expect(await saveOpenWork()).toBe(false);
  expect(calls).toEqual(['sheet', 'sheet', 'asana']);
  asana.abort();
  expect(await saveOpenWork()).toBe(true);
  sheet.abort();
  expect(await saveOpenWork()).toBe(true);
  expect(calls).toHaveLength(4);
});
