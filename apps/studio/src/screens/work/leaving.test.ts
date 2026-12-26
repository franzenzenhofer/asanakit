import { expect, it } from 'vitest';
import { mine } from '../../../tests/store-documents.js';
import { readWork } from '../../engine/work.js';
import { createDesk, workStored, type Work } from './leaving.js';

type Closed = Awaited<ReturnType<Work['close']>>;

const desk = createDesk<Work>({ find: () => Promise.resolve(undefined), pageFor: (id) => ({ page: 'sheet-builder', id }) });

it('whoever reads the store waits until the work that a screen has just left is in it', async () => {
  const { document } = await readWork('sheet', mine('asanakit: 3\nkind: sheet\nid: monday\nname: Monday\n'));
  const events: string[] = [];
  let store = (): void => undefined;
  const closing = new Promise<Closed>((resolve) => {
    store = (): void => { events.push('stored'); resolve({ saving: 'saved', document }); };
  });
  const left = desk.leave({ session: { state: { document } }, close: () => closing });
  const reading = workStored().then(() => { events.push('read'); });
  await new Promise((resolve) => { setTimeout(resolve, 20); });
  store();
  await Promise.all([left, reading]);
  expect(events).toEqual(['stored', 'read']);
});
