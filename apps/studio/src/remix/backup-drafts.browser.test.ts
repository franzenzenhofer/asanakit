import type { Browser } from 'playwright';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { launch } from '../../tests/browser/chromium.js';
import { askDatabase, openTab } from '../../tests/browser/store-tab.js';
import { draftOf } from '../../tests/drafts.js';
import { daySheet, stance, STANCE } from '../../tests/save-documents.js';
import { bundledText, mine } from '../../tests/store-documents.js';
import { hashOf } from '../engine/membership.js';
import { earlierOf } from '../engine/received-file.js';
import { receive } from '../engine/received.js';
import { INITIAL_SETTINGS } from '../engine/settings.js';
import { makeBackup } from '../share/backup.js';
import { readFile } from '../share/given.js';
import { planDrafts } from './drafts-import.js';
import { generalSheet } from './general.js';
import { decide, type Item } from './import.js';
import { planAll } from './import-all.js';
import { planSettings } from './settings-import.js';

let browser: Browser;

beforeAll(async () => {
  browser = await launch();
});

afterAll(() => browser.close());

it('a backup brings sheets, variations, drafts and settings to an empty device', async () => {
  const { store } = await openTab(await browser.newContext());
  await store.change([
    { do: 'add', ...mine(stance(40)), earlierHashes: [await hashOf({ text: stance(10) })] }, { do: 'add', ...mine(await daySheet('tuesday', [STANCE, 'pose: savasana'])) },
    { do: 'add', ...mine(generalSheet(INITIAL_SETTINGS).text) }, { do: 'add', text: await daySheet('hers', ['pose: savasana']), origin: 'received' },
  ]);
  const tree = { text: bundledText('vrksasana') };
  const draft = await draftOf(tree, 40, { isMine: false });
  await store.change([{ do: 'keep-draft', was: undefined, draft: { ...draft, typed: { text: 'half\n---\n a: "b', beside: draft.now.text } } }]);
  const settings = { ...INITIAL_SETTINGS, style: 'blueprint' };
  const work = await store.work();
  const made = await makeBackup({ ...work, settings }, new Date());
  if ('fault' in made) throw new Error(JSON.stringify(made.fault));

  const reading = await readFile(made.file.content);
  if (!('several' in reading)) throw new Error('no backup');
  const { documents, places, drafts = [], problems } = reading.several;
  expect(problems).toEqual([]);
  const items = await Promise.all(documents.map(async (document): Promise<Item> => {
    const { kind, id, name, text, origin } = document;
    const received = await receive(text, undefined, places);
    if ('fault' in received) throw new Error(received.fault.code);
    const incoming = { kind, ...received, earlierHashes: earlierOf(document, received.hash), origin, from: 'backup' } as const;
    return { kind, id, name, incoming, decision: decide(incoming, { own: undefined, library: undefined }) };
  }));
  const empty = await browser.newContext();
  const device = await openTab(empty);
  const plans = await planAll(items, () => undefined);
  await device.store.change([...plans.flatMap(({ change }) => change ?? []), ...planDrafts(drafts, []).changes]);
  const restored = await device.store.work();
  const content = ({ objects }: typeof work): unknown => objects.map(({ kind, id, name, hash, origin, earlierHashes }) => ({ kind, id, name, hash, origin, earlierHashes }));
  expect(content(restored)).toEqual(content(work));
  expect(restored.drafts).toEqual(work.drafts);
  expect(restored.drafts.drafts).toHaveLength(1);
  const plan = planSettings(reading.several.settings, await askDatabase(device.page, 'get', 'chosen', 'settings'));
  expect(plan).toEqual({ way: 'take', settings });
  await empty.close();
});
