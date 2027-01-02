import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import type { Browser, BrowserContext, Locator, Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import { launch } from '../../../tests/browser/chromium.js';
import { askDatabase, openStoreIn } from '../../../tests/browser/store-tab.js';
import { limitStorage, secureStudio } from '../../../tests/browser/studio.js';
import { draftOf } from '../../../tests/drafts.js';
import { recordOf } from '../../../tests/records.js';
import { daySheet, stance, STANCE } from '../../../tests/save-documents.js';
import { asanaHash, bundledText, mine, poseText } from '../../../tests/store-documents.js';
import type { ContentHash } from '../../engine/documents.js';
import { INITIAL_SETTINGS } from '../../engine/settings.js';
import { generalSheet } from '../../remix/general.js';
import { makeBackup } from '../../share/backup.js';
import type { AsanaDraft } from '../../store/draft-record.js';
import type { ObjectStore, StoredWork } from '../../store/objects.js';

let browser: Browser;
let context: BrowserContext;
let page: Page;
let store: ObjectStore;

/** A device on which nobody has used the Studio. */
const newDevice = async (room?: number): Promise<void> => {
  context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  page = await context.newPage();
  await page.goto(secureStudio());
  if (room !== undefined) await limitStorage(page, room);
  store = await openStoreIn(page);
};

beforeAll(async () => {
  browser = await launch();
});

afterAll(() => browser.close());

beforeEach(() => newDevice());

afterEach(() => context.close());

const button = (name: string): Locator => page.getByRole('button', { name, exact: true });
const said = (text: string): Promise<void> => page.locator('.message', { hasText: text }).waitFor();
const go = (address: string): Promise<void> => page.evaluate((to) => { location.hash = to; }, address);

const backUp = async (): Promise<string> => {
  await go('#/home/sheets');
  const [download] = await Promise.all([page.waitForEvent('download'), button('Back up now').click()]);
  return readFile(await download.path(), 'utf8');
};

const choose = async (text: string): Promise<void> => {
  await go('#/import');
  await page.locator('input[type="file"]').setInputFiles({ name: 'backup.yaml', mimeType: 'text/plain', buffer: Buffer.from(text) });
};

const keepDraft = async (draft: AsanaDraft): Promise<void> => void await store.change([{ do: 'keep-draft', was: undefined, draft }]);

/** What has to come back. The days of the objects are those of this device. */
const content = ({ objects, drafts }: StoredWork): unknown =>
  ({ drafts, objects: objects.map(({ kind, id, name, hash, origin, earlierHashes }) => ({ kind, id, name, hash, origin, earlierHashes })) });

const treeDraft = (knee: number): Promise<AsanaDraft> => draftOf({ text: bundledText('vrksasana') }, knee, { isMine: false });

it('a backup brings sheets, variations, drafts and settings to an empty device, and nothing the second time', async () => {
  await store.change([
    { do: 'add', ...mine(stance(40)), earlierHashes: [await asanaHash(stance(10)) as ContentHash] }, { do: 'add', ...mine(await daySheet('tuesday', [STANCE, 'pose: savasana'])) },
    { do: 'add', ...mine(generalSheet(INITIAL_SETTINGS).text) }, { do: 'add', text: await daySheet('hers', ['pose: savasana']), origin: 'received' },
  ]);
  const draft = await treeDraft(40);
  // Half a word that looks like the end of a document.
  await keepDraft({ ...draft, typed: { text: 'half\n---\n a: "b', beside: draft.now.text } });
  const settings = { ...INITIAL_SETTINGS, style: 'blueprint' };
  await askDatabase(page, 'put', settings, 'settings');
  const before = content(await store.work());
  const text = await backUp();
  await context.close();

  await newDevice();
  await choose(text);
  await page.getByText("1 draft comes with it: 'Tree Pose'.").waitFor();
  expect(await store.work()).toEqual({ objects: [], unreadable: [], drafts: { drafts: [], unreadable: [] } });
  await button('Import').click();
  await said('4 added. Your settings are here too. 1 draft is here too.');
  expect(content(await store.work())).toEqual(before);
  expect(await askDatabase(page, 'get', 'chosen', 'settings')).toEqual(settings);

  await button('Import something else').click();
  await choose(text);
  await page.getByText('Nothing to import.').waitFor();
  expect(await button('Import').count()).toBe(0);
  expect(await page.getByText(/draft/).count()).toBe(0);
});

it('a draft that was begun on this device stays, and Import says so', async () => {
  await keepDraft(await treeDraft(40));
  await keepDraft(await draftOf({ text: stance(10) }, 40, { isMine: true }));
  const text = await backUp();
  await context.close();

  await newDevice();
  const own = await treeDraft(20);
  await keepDraft(own);
  await choose(text);
  await page.getByText("1 draft comes with it: 'Short stance'.").waitFor();
  await page.getByText("This device keeps its own draft of 'Tree Pose'. The backup has another one.").waitFor();
  await page.getByText('Only the drafts are new here.').waitFor();
  await button('Import').click();
  await said('1 draft is here too.');
  const { drafts } = await store.drafts();
  expect(drafts).toHaveLength(2);
  expect(drafts).toContainEqual(own);
});

it('a draft that finds no room takes nothing else in with it', async () => {
  const draft = await treeDraft(40);
  const big = { ...draft, typed: { text: randomBytes(500_000).toString('hex'), beside: draft.now.text } };
  const made = await makeBackup({ objects: [await recordOf(mine(poseText('palm', 'Palm')))], unreadable: [], drafts: { drafts: [big], unreadable: [] } }, new Date());
  if ('fault' in made) throw new Error(made.fault.code);
  await context.close();

  await newDevice(400_000);
  await choose(await made.file.content.text());
  await button('Import').click();
  await said('This device has no room left for Studio, so nothing was changed.');
  expect(await store.work()).toEqual({ objects: [], unreadable: [], drafts: { drafts: [], unreadable: [] } });
});
