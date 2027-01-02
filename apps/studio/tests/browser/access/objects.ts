/** The screens that show one asana, one sheet or one collection, and the pages about where it comes from. */
import type { Route } from '../../../src/router.js';
import { poseText } from '../../store-documents.js';
import { add, bareSheet, button, field, firstChange, open, page, said, SAVED, store, title } from '../builder-tab.js';
import { collectionText } from '../collection-tab.js';
import {
  addDay, addFlow, addGap, addPlough, addShort, damage, dialog, drawn, NOBODY_HAS, openFlow, row, search, shows, tab,
} from './fixtures.js';
import type { States } from './state.js';

const WARRIOR = '#/asana/virabhadrasana-b';
const HATHA = '#/sheet/hatha-beginner';

const openAsana = async (address: string): Promise<void> => {
  await open(address);
  await drawn('.asana-stage');
};

const turnTo3d = async (): Promise<void> => {
  await openAsana(WARRIOR);
  await page.getByRole('radiogroup', { name: 'Show the figure in' }).getByText('3D').click();
};

const ASANA: States = [
  { name: 'of the Library', reach: () => openAsana(WARRIOR) },
  { name: 'of my own', reach: async () => { await addShort(); await openAsana('#/asana/short'); } },
  { name: 'that was received', reach: async () => { await addShort('received'); await openAsana('#/asana/short'); } },
  { name: 'in 3D', reach: async () => { await turnTo3d(); await page.getByRole('slider').waitFor(); } },
  {
    name: 'where 3D cannot be shown',
    reach: async () => { await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; }); await turnTo3d(); await button('Retry').waitFor(); },
  },
  { name: 'with a newer drawing', reach: async () => { await addPlough(); await open('#/asana/plough'); await button('Review').waitFor(); } },
  { name: 'after it was saved', reach: async () => { await openAsana(WARRIOR); await button('Save').click(); await button('Other sheets').waitFor(); } },
  { name: 'that is saved', reach: async () => { await addFlow(); await openAsana('#/asana/vrksasana'); await button(SAVED).waitFor(); } },
  { name: 'that is not here', reach: async () => { await open('#/asana/nobody'); await shows('This asana is not on this device.'); } },
  { name: 'that is damaged', reach: async () => { await damage(await addShort()); await open('#/asana/short'); await said('Studio cannot read the asana'); } },
];

const addChanged = async (): Promise<void> => {
  const was = await add(poseText('tree', 'Tree', 5));
  await store.change([{ do: 'replace', was, text: poseText('tree', 'Tree', 48), origin: 'made-here' }]);
};

const addTrail = (): Promise<unknown> => add(poseText('late', 'Late tree').replace('figure:', `derivedFrom:
  - { id: near, name: Near tree, hash: '${NOBODY_HAS}', by: Ada }
  - { id: tadasana, name: Mountain Pose, hash: '${NOBODY_HAS}' }
figure:`));

/** So many that the list "Save to" has a search. */
const addMany = async (): Promise<void> => {
  for (let n = 1; n <= 8; n += 1) await add(bareSheet(`s-${n}`, `Class ${n}`));
};

const ASANA_PAGES = {
  asana: ASANA,
  'asana-other': [{ name: 'the one that the Library has now', reach: async () => { await openAsana('#/asana/halasana/other-drawing'); } }],
  'asana-save': [
    { name: 'of the Library', reach: async () => { await addFlow(); await open('#/asana/vrksasana/save'); await page.getByRole('checkbox', { name: 'Tuesday beginners' }).waitFor(); } },
    { name: 'of my own', reach: async () => { await addShort(); await open('#/asana/short/save'); await page.getByRole('checkbox', { name: 'General' }).waitFor(); } },
    { name: 'with a new sheet', reach: async () => { await open(`${WARRIOR}/save`); await field('Name of the new sheet').fill('Evening'); } },
    { name: 'with a new sheet that has no name', reach: async () => { await open(`${WARRIOR}/save`); await dialog().getByText('New sheet').click(); await dialog().getByRole('button', { name: 'Save' }).click(); await shows('Type a name for the new sheet.'); } },
    { name: 'with two sheets of one name', reach: async () => { await add(bareSheet('one', 'Tuesday')); await add(bareSheet('two', 'Tuesday')); await open(`${WARRIOR}/save`); await page.getByText(/^Changed today at/).first().waitFor(); } },
    { name: 'with many sheets', reach: async () => { await addMany(); await open(`${WARRIOR}/save`); await search('zzz'); await shows("Nothing called 'zzz'."); } },
  ],
  'asana-share': [
    { name: 'of the Library', reach: async () => { await open(`${WARRIOR}/share`); await shows('What is included'); } },
    { name: 'of my own', reach: async () => { await addShort(); await open('#/asana/short/share'); await shows('What is included'); } },
  ],
  'asana-export': [{ name: 'its files', reach: async () => { await open(`${WARRIOR}/export`); await button('Save PNG').waitFor(); } }],
  'asana-origin': [
    { name: 'of a variation', reach: async () => { await addShort(); await open('#/asana/short/origin'); await drawn('.version'); } },
    { name: 'of one of the Library', reach: async () => { await open(`${WARRIOR}/origin`); await shows('Where it comes from'); } },
    { name: 'with parents that are not here', reach: async () => { await addTrail(); await open('#/asana/late/origin'); await shows('Near tree'); } },
    { name: 'after going back to the original', reach: async () => { await addShort(); await open('#/asana/short/origin'); await button('Go back to the original').click(); await button('Undo').waitFor(); } },
  ],
  'asana-versions': [{ name: 'with one earlier version', reach: async () => { await addChanged(); await open('#/asana/tree/versions'); await drawn('.origin-versions'); } }],
  'asana-review': [
    { name: 'of a newer drawing', reach: async () => { await addPlough(); await open('#/asana/plough/review'); await drawn('.version'); } },
    { name: 'of one that is not mine', reach: async () => { await open(`${WARRIOR}/review`); await shows('is not yours'); } },
  ],
} satisfies Partial<Record<Route['page'], States>>;

const SHEET: States = [
  { name: 'of the Library', reach: async () => { await open(HATHA); await drawn('.step'); } },
  {
    name: 'of the Library, where Edit asks because a copy is there',
    reach: async () => { await addFlow(); await open(HATHA); await button('Edit').click(); await button('Open your copy').waitFor(); await drawn('.step'); },
  },
  { name: 'of my own', reach: async () => { await openFlow(); await drawn('.step'); } },
  { name: 'that was received', reach: async () => { await addDay('received'); await open('#/sheet/day'); await drawn('.step'); } },
  { name: 'with a newer drawing', reach: async () => { await addDay(); await open('#/sheet/day'); await button('Review').waitFor(); await drawn('.step'); } },
  { name: 'without steps', reach: async () => { await add(bareSheet('monday', 'Monday')); await open('#/sheet/monday'); await button('Add asanas').waitFor(); } },
  { name: 'with a step that has no figure', reach: async () => { await addGap(); await open('#/sheet/gap'); await page.locator('.no-figure').waitFor(); } },
  {
    name: 'where the screen cannot be kept on',
    reach: async () => {
      await page.addInitScript(() => { navigator.wakeLock.request = () => Promise.reject(new Error('Not now')); });
      await open(HATHA);
      await page.locator('.check-row', { hasText: 'Keep screen on' }).click();
      await said('The screen may turn off by itself');
    },
  },
  { name: 'that is not here', reach: async () => { await open('#/sheet/nobody'); await shows('This sheet is not on this device.'); } },
  { name: 'that is damaged', reach: async () => { await damage(await addFlow()); await open('#/sheet/flow'); await said('Studio cannot read the sheet'); } },
];

const openPrint = async (address: string): Promise<void> => {
  await open(`${address}/print`);
  await drawn('.paper');
};

const fitTo = (name: string): Promise<void> => page.getByRole('radiogroup', { name: 'Fit to' }).getByText(name, { exact: true }).click();

const PRINT: States = [
  { name: 'of the Library', reach: () => openPrint(HATHA) },
  { name: 'of my own, with a number of asanas per row', reach: async () => { await addFlow(); await openPrint('#/sheet/flow'); await fitTo('Free'); await field('Asanas per row').waitFor(); } },
  { name: 'that has no room on two pages', reach: async () => { await openPrint('#/sheet/ashtanga-primary'); await fitTo('Two pages'); await page.locator('.message').waitFor(); } },
  { name: 'a picture for each page', reach: async () => { await openPrint('#/sheet/ashtanga-primary'); await button('PNG').click(); await button('Save page 1').waitFor(); } },
  { name: 'the file', reach: async () => { await openPrint(HATHA); await button('Files').click(); await button('Save sheet file').waitFor(); } },
  { name: 'with nothing to print', reach: async () => { await add(bareSheet('monday', 'Monday')); await open('#/sheet/monday/print'); await shows('Nothing to print yet.'); } },
  { name: 'with a step that has no figure', reach: async () => { await addGap(); await open('#/sheet/gap/print'); await said('has no figure'); } },
];

const changeFlow = async (): Promise<void> => {
  const was = await addFlow();
  await store.change([{ do: 'replace', was, text: was.text.replace('count: 8', 'count: 3'), origin: 'made-here' }]);
};

const SHEET_PAGES = {
  sheet: SHEET,
  'sheet-print': PRINT,
  /** Only its title, until E12-07 builds the page of an asana again. Nothing leads here before. */
  'sheet-step': [{ name: 'with its title', reach: async () => { await open(`${HATHA}/asana/1-1`); await title('Asana').waitFor(); } }],
  'sheet-share': [
    { name: 'with notes', reach: async () => { await openFlow('/share'); await field('Include notes').waitFor(); } },
    { name: 'that cannot leave the device', reach: async () => { await addGap(); await open('#/sheet/gap/share'); await dialog().locator('.message').waitFor(); } },
  ],
  'sheet-origin': [{ name: 'with a parent', reach: async () => { await openFlow('/origin'); await shows('Where it comes from'); } }],
  'sheet-versions': [{ name: 'with one earlier version', reach: async () => { await changeFlow(); await open('#/sheet/flow/versions'); await drawn('.origin-versions'); } }],
  'sheet-review': [
    { name: 'of a newer drawing', reach: async () => { await addDay(); await open('#/sheet/day/review'); await drawn('.version'); } },
    { name: 'after Keep', reach: async () => { await addDay(); await open('#/sheet/day/review'); await button('Keep for Plough Pose').click(); await button('Undo').waitFor(); } },
  ],
} satisfies Partial<Record<Route['page'], States>>;

const openCourse = async (below = ''): Promise<void> => {
  await addFlow();
  await add(poseText('palm', 'Palm'));
  await add(collectionText('course', 'Course', ['sheet flow', 'pose palm', 'pose nobody']));
  await open(`#/collection/course${below}`);
  await row('Tuesday beginners').waitFor();
};

const selectPalm = async (): Promise<void> => {
  await openCourse('/edit');
  await button('Select').click();
  await page.locator('.check-row', { hasText: 'Palm' }).click();
  await shows('1 selected');
};

const COLLECTION_PAGES = {
  collection: [
    { name: 'with one that is not here', reach: async () => { await openCourse(); await drawn('.object-cover'); } },
    { name: 'with nothing in it', reach: async () => { await add(collectionText('course', 'Course', [])); await open('#/collection/course'); await shows('Nothing is in it yet.'); } },
    { name: 'that was received', reach: async () => { await add(collectionText('course', 'Course', ['sheet hatha-beginner']), 'received'); await open('#/collection/course'); await drawn('.object-cover'); } },
    { name: 'that is not here', reach: async () => { await open('#/collection/nobody'); await shows('This collection is not on this device.'); } },
  ],
  'collection-edit': [
    { name: 'as it is', reach: async () => { await openCourse('/edit'); await drawn('.object-cover'); } },
    { name: 'some selected', reach: selectPalm },
    { name: 'after one was taken out', reach: async () => { await selectPalm(); await button('Remove').click(); await said('taken out of this collection'); } },
    { name: 'while it gets a name', reach: async () => { await openCourse('/edit'); await button('Rename').click(); await field('Name of this collection').waitFor(); } },
    { name: 'that was received', reach: async () => { await add(collectionText('course', 'Course', ['sheet hatha-beginner']), 'received'); await open('#/collection/course/edit'); await firstChange().waitFor(); } },
  ],
  'collection-add': [
    { name: 'sheets', reach: async () => { await openCourse('/edit/add'); await dialog().locator('.object-cover svg').first().waitFor(); } },
    { name: 'asanas', reach: async () => { await openCourse('/edit/add'); await tab('Asanas'); await dialog().locator('.object-cover svg').first().waitFor(); } },
    { name: 'a search that finds nothing', reach: async () => { await openCourse('/edit/add'); await search('zzz'); await shows('No sheet has this name.'); } },
  ],
  'collection-share': [{ name: 'its file', reach: async () => { await openCourse('/share'); await button('Download file').waitFor(); } }],
} satisfies Partial<Record<Route['page'], States>>;

export const ASANAS = ASANA_PAGES;
export const SHEETS = { ...SHEET_PAGES, ...COLLECTION_PAGES };
