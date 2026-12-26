/** The screens for what somebody sent: a link that is opened, and Import. */
import type { Route } from '../../../src/router.js';
import { poseText } from '../../store-documents.js';
import { add, bareSheet, button, field, open, page, title } from '../builder-tab.js';
import { addDay, addFlow, addShort, drawn, file, openFile, openLink, shows } from './fixtures.js';
import type { States } from './state.js';

const [MINE, THEIRS] = [poseText('tree', 'Tree', 10), poseText('tree', 'Tree', 48)];

/** The text of something that is not on this device any more: what a link holds comes from another one. */
const sent = async (): Promise<string> => (await addFlow()).text.replace('id: flow', 'id: theirs');

const openSheet = async (): Promise<void> => {
  await openLink(await sent());
  await drawn(':is(.step, .paper)');
};

const openBoth = async (): Promise<void> => {
  await add(MINE);
  await openLink(THEIRS);
  await page.getByText('Bent or turned another way').waitFor();
};

const RECEIVE: States = [
  { name: 'a sheet', reach: openSheet },
  { name: 'a sheet that was kept', reach: async () => { await openSheet(); await button('Keep').click(); await button('Open it').waitFor(); } },
  { name: 'the print of a sheet', reach: async () => { await openSheet(); await button('Print').click(); await title('Print preview').waitFor(); await drawn('.paper'); } },
  { name: 'an asana', reach: async () => { await openLink(poseText('palm', 'Palm')); await drawn('.received-asana'); } },
  { name: 'an asana that both have changed', reach: openBoth },
  { name: 'a link with a part missing', reach: async () => { await open('#/i/1abc'); await page.locator('.message-error').waitFor(); } },
];

const openCourse = async (): Promise<void> => {
  await add(MINE);
  await addShort();
  await openFile(file(THEIRS, bareSheet('monday', 'Monday'), poseText('short', 'Short stance'), poseText('palm', 'Palm')));
  await page.getByText('Bent or turned another way').first().waitFor();
};

export const ARRIVALS = {
  receive: RECEIVE,
  import: [
    { name: 'as it opens', reach: async () => { await open('#/import'); await title('Import').waitFor(); } },
    { name: 'a text that is no sheet', reach: async () => { await open('#/import'); await field('Or paste a link or a text').fill('hello'); await button('Open').click(); await page.locator('.message-error').waitFor(); } },
    { name: 'a file with two questions', reach: openCourse },
    { name: 'after the import', reach: async () => { await openCourse(); await button('Import').click(); await shows('2 added'); } },
    { name: 'a file with one sheet', reach: async () => { await openFile((await addDay()).text.replace('id: day', 'id: theirs')); await drawn(':is(.step, .paper)'); } },
  ],
} satisfies Partial<Record<Route['page'], States>>;
