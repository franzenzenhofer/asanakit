/** The screens around the objects: Home, Library, My work, Recently deleted, Settings, and an address without a page. */
import type { Route } from '../../../src/router.js';
import { add, bareSheet, button, open, other, page, said, store, title } from '../builder-tab.js';
import { collectionText } from '../collection-tab.js';
import { askDatabase } from '../store-tab.js';
import { insecureStudio } from '../studio.js';
import { addDraft, addFlow, addShort, damage, dialog, drawn, row, search, shows, tab } from './fixtures.js';
import type { Exception, States } from './state.js';

const openLibrary = async (): Promise<void> => {
  await open('#/asanas');
  await drawn('.asana-tile');
};

const refuseSettings = (): Promise<unknown> => askDatabase(other, 'put', { style: 'ink', paper: 'letter', startSide: 'left' }, 'settings');

const chip = (name: string): Promise<void> => page.locator('.chip', { hasText: name }).first().click();

const IN_A_TASK: readonly Exception[] = (['no-logo', 'no-settings'] as const)
  .map((rule) => ({ rule, element: 'body', reason: 'A task has the window for itself, and Close leads back.' }));

const LIBRARY: States = [
  { name: 'as it opens', reach: openLibrary },
  { name: 'a search that finds one of mine', reach: async () => { await addShort(); await openLibrary(); await search('short'); await shows('Yours'); } },
  { name: 'a search that finds nothing', reach: async () => { await openLibrary(); await search('wariorr zz'); await shows('No asana of this name'); } },
  {
    name: 'filters that hide every find',
    reach: async () => { await openLibrary(); await chip('Level 5'); await search('mountain'); await button('Clear filters').waitFor(); },
  },
  { name: 'with nothing of mine', reach: async () => { await openLibrary(); await chip('Yours'); await shows('Nothing of yours yet'); } },
  { name: 'with something of mine', reach: async () => { await addShort(); await openLibrary(); await chip('Yours'); await drawn('.asana-tile'); } },
  {
    name: 'some of mine ticked',
    reach: async () => { await addShort(); await openLibrary(); await chip('Yours'); await button('Select').click(); await page.locator('.asana-tile').click(); await shows('1 chosen'); },
    exceptions: IN_A_TASK,
  },
  {
    name: 'a search while one of mine is damaged',
    reach: async () => { await damage(await addShort()); await openLibrary(); await search('tree'); await said('One of your own asanas is damaged'); },
  },
  { name: 'settings that Studio cannot use', reach: async () => { await refuseSettings(); await open('#/asanas'); await button('Open Settings').waitFor(); } },
  {
    name: 'without its typeface',
    reach: async () => { await page.route('**/*.woff2', (route) => route.abort()); await open('#/asanas'); await page.locator('.typeface-notice').waitFor(); },
    exceptions: [
      { rule: 'no-logo', element: 'body', reason: 'Without the typeface there is nothing to write the wordmark with.' },
      { rule: 'no-settings', element: 'body', reason: 'Nothing but Retry leads on from this notice.' },
    ],
  },
];

const addWork = async (): Promise<void> => {
  await addFlow();
  await add(bareSheet('monday', 'Monday'), 'received');
  await addShort();
  await add(collectionText('course', 'Course', ['sheet flow', 'pose short']));
};

const openWork = async (): Promise<void> => {
  await open('#/home/sheets');
  await page.getByRole('tablist').waitFor();
};

const openFilled = async (): Promise<void> => {
  await addWork();
  await openWork();
};

const selectMonday = async (): Promise<void> => {
  await openFilled();
  await tab('Sheets');
  await button('Select').click();
  await page.locator('.check-row', { hasText: 'Monday' }).click();
  await shows('1 selected');
};

const openHome = async (): Promise<void> => {
  await open('#/home');
  await drawn('.home-card');
};

const HOME: States = [
  { name: 'on a first visit', reach: async () => { await openHome(); } },
  { name: 'with work to continue', reach: async () => { await addWork(); await addDraft(); await openHome(); await shows('shared with you'); } },
  {
    name: 'sheets to select',
    reach: async () => { await addWork(); await openHome(); await button('Select').click(); await page.locator('.check-row', { hasText: 'Monday' }).click(); await shows('1 chosen'); },
    exceptions: IN_A_TASK,
  },
  { name: 'something that nobody can read', reach: async () => { await damage(await addFlow()); await openHome(); await said('Studio cannot read the sheet'); } },
  {
    name: 'when a backup is due',
    reach: async () => { for (let n = 0; n < 10; n += 1) await add(bareSheet(`day-${n}`, `Day ${n}`)); await openHome(); await button('Back up now').waitFor(); },
  },
  {
    name: 'the way to the home screen of an iPhone',
    reach: async () => {
      await page.addInitScript(() => { Object.defineProperty(navigator, 'standalone', { value: false }); });
      await open('#/home');
      await button('New sheet').click();
      await page.waitForURL(/#\/sheet\/[^/]+\/edit$/);
      await open('#/home');
      await dialog().waitFor();
    },
  },
  { name: 'on an address without https', reach: async () => { await page.goto(`${insecureStudio()}/#/home`); await said('Studio can keep your work only on a page'); } },
];

const MY_WORK: States = [
  { name: 'with nothing in it', reach: async () => { await openWork(); await shows('You have no sheets yet.'); } },
  { name: 'sheets', reach: async () => { await openFilled(); await tab('Sheets'); await drawn('.object-cover'); } },
  { name: 'asanas', reach: async () => { await openFilled(); await tab('Asanas'); await row('Short stance').waitFor(); } },
  { name: 'collections', reach: async () => { await openFilled(); await tab('Collections'); await row('Course').waitFor(); } },
  { name: 'no sheets yet', reach: async () => { await addShort(); await openWork(); await tab('Sheets'); await shows('You have no sheets yet.'); } },
  { name: 'a search that finds it in another tab', reach: async () => { await openFilled(); await search('short'); await button('Show 1 asana').waitFor(); } },
  { name: 'a search that finds nothing', reach: async () => { await openFilled(); await search('zzz'); await shows("Nothing called 'zzz'"); } },
  { name: 'some selected', reach: selectMonday },
  { name: 'after something was deleted', reach: async () => { await selectMonday(); await button('Delete').click(); await button('Undo').waitFor(); } },
  { name: 'something that nobody can read', reach: async () => { await damage(await addFlow()); await openWork(); await said('Studio cannot read the sheet'); } },
  {
    name: 'after a backup',
    reach: async () => { await openFilled(); await Promise.all([page.waitForEvent('download'), button('Back up now').click()]); await said('Your backup is the file'); },
  },
];

const deleteFlow = async (): Promise<void> => {
  const was = await addFlow();
  await store.change([{ do: 'remove', was }]);
  await open('#/home/deleted');
  await row('Tuesday beginners').waitFor();
};

const DELETED: States = [
  { name: 'with nothing in it', reach: async () => { await open('#/home/deleted'); await shows('Nothing is here now.'); } },
  { name: 'with a sheet', reach: async () => { await deleteFlow(); await drawn('.object-cover'); } },
  { name: 'after it was restored', reach: async () => { await deleteFlow(); await row('Tuesday beginners').getByRole('button').click(); await page.locator('.message').waitFor(); } },
];

const SETTINGS: States = [
  { name: 'as they are', reach: async () => { await open('#/settings'); await drawn('.radio-row'); } },
  { name: 'that Studio cannot use', reach: async () => { await refuseSettings(); await open('#/settings'); await page.locator('.settings-trouble .message').waitFor(); } },
];

const UNKNOWN: States = [{ name: 'an address without a page', reach: async () => { await open('#/nowhere'); await title('Page not found').waitFor(); } }];

export const PLACES = { asanas: LIBRARY, home: HOME, 'my-work': MY_WORK, deleted: DELETED, settings: SETTINGS, unknown: UNKNOWN } satisfies Partial<Record<Route['page'], States>>;
