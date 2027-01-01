/** The screens on which something is changed: the asana editor and the sheet builder. */
import type { Route } from '../../../src/router.js';
import type { PanelName } from '../../../src/screens/editor/panels.js';
import { libraryHash } from '../../store-documents.js';
import { add, bareSheet, button, field, firstChange, open, openMove, page, pick, sections, title } from '../builder-tab.js';
import { addShort, addSpread, dialog, drawn, openFlow, openStep, search, shows, tab } from './fixtures.js';
import type { Exception, ScreenState, States } from './state.js';

const openEditor = async (id = 'short'): Promise<void> => {
  await open(`#/asana/${id}/edit`);
  await drawn('.editor-stage');
};

const openShort = async (): Promise<void> => {
  await addShort();
  await openEditor();
};

const openPrecise = async (part?: 'Camera' | 'Muscles' | 'Text'): Promise<void> => {
  await openShort();
  await tab('Precise');
  if (part !== undefined) await page.locator('summary', { hasText: part }).click();
};

const spoilText = async (): Promise<void> => {
  await openPrecise('Text');
  await field('YAML text').fill((await field('YAML text').inputValue()).replace(/^figure:$/m, 'figur: 1\nfigure:').replace('elevation: -59', 'elevation: 999'));
  await page.getByRole('list', { name: 'What is wrong in the text' }).waitFor();
};

/** The hash of an asana alone is wider than a phone. */
const LINES: readonly Exception[] = [{
  rule: 'two-way-scrolling', element: 'textarea.source',
  reason: 'In YAML the spaces at the beginning of a line say what belongs together, and "Show line" leads to a line. So none is broken in two.',
}];

const takeKnee = async (): Promise<void> => {
  await openShort();
  await openMove();
  await field('Part of the body').selectOption('kneeL');
  await button('Bend').first().click();
  await shows('Left knee, bent more');
};

/** The parts of the panel. A new one is missing here until it has its line, and the types say so. */
const PANELS: Readonly<Record<PanelName, ScreenState>> = {
  choose: { name: 'Choose', reach: async () => { await openShort(); await tab('Choose'); await drawn('.picture'); } },
  move: { name: 'Move', reach: async () => { await openShort(); await openMove(); await page.locator('.pull-dot').first().waitFor(); } },
  precise: { name: 'Precise, Joints', reach: async () => { await openPrecise(); await field('Joint').waitFor(); } },
  details: {
    name: 'Details',
    reach: async () => { await openShort(); await tab('Details'); await field('Sanskrit name').waitFor(); },
    exceptions: [{
      rule: 'cut-off', element: '.editor select', on: 'laptop',
      reason: "With text of twice the size the end of 'Hand, as in Warrior II' has no room. A select has one line, and its open list says all of it.",
    }],
  },
};

const borrowArms = async (): Promise<void> => {
  await openShort();
  await tab('Choose');
  await page.getByRole('radiogroup', { name: 'Part of the body' }).getByText('Arms', { exact: true }).click();
  await page.locator('.borrow-from .picture').first().scrollIntoViewIfNeeded();
  await drawn('.borrow-from .picture');
};

/** Downward-Facing Dog with the left hand off the floor. */
const addLifted = async (): Promise<unknown> => add(`asanakit: 3
kind: pose
id: lifted
name: Lifted
extends: { id: adho-mukha-svanasana, hash: '${await libraryHash('adho-mukha-svanasana')}' }
shows: left
figure: { aim: { upperArmL: { elevation: -15 }, forearmL: { elevation: -15 } } }
`);

const askAboutSheets = async (): Promise<void> => {
  await addSpread();
  await openEditor('mine');
  await tab('Details');
  await field('Name of this asana').fill('My low tree');
  await button('Done').click();
  await button('Update them').click();
  await dialog().getByText('Leave them').waitFor();
};

const EDITOR: States = [
  PANELS.move,
  ...Object.values(PANELS).filter((panel) => panel !== PANELS.move),
  { name: 'Move, with a knee', reach: takeKnee },
  { name: 'Move, with a foot on the floor', reach: async () => { await openShort(); await openMove(); await field('Part of the body').selectOption('footL'); await button('Release').waitFor(); } },
  { name: 'Move, in 3D', reach: async () => { await openShort(); await openMove(); await page.getByRole('radiogroup', { name: 'Show the figure in' }).getByText('3D', { exact: true }).click(); await page.locator('.pull-dot').first().waitFor(); } },
  { name: 'Precise, Camera', reach: async () => { await openPrecise('Camera'); await field('Drawn from').waitFor(); } },
  { name: 'Precise, Muscles', reach: async () => { await openPrecise('Muscles'); await page.getByRole('radiogroup', { name: 'What the muscles do' }).waitFor(); } },
  { name: 'Precise, Text', reach: async () => { await openPrecise('Text'); await field('YAML text').waitFor(); }, exceptions: LINES },
  { name: 'Precise, a text that is not valid', reach: spoilText, exceptions: LINES },
  { name: 'arms to borrow', reach: borrowArms },
  { name: 'nobody to borrow from', reach: async () => { await borrowArms(); await search('xylophone'); await shows('No other asana has this name.'); } },
  { name: 'something wrong with the body', reach: async () => { await addLifted(); await openEditor('lifted'); await button('Reach down').waitFor(); } },
  { name: 'an asana that sheets show', reach: async () => { await addSpread(); await openEditor('mine'); await page.locator('.scope').waitFor(); } },
  { name: 'the choice for these sheets', reach: askAboutSheets },
  { name: 'some of these sheets', reach: async () => { await askAboutSheets(); await dialog().getByText('Choose', { exact: true }).click(); await field('Monday').waitFor(); } },
  {
    name: 'an asana of the Library before the first change',
    reach: async () => { await open('#/asana/virabhadrasana-b'); await button('Edit').click(); await drawn('.editor-stage'); await firstChange().waitFor(); },
  },
  { name: 'an asana that is not here', reach: async () => { await open('#/asana/nobody/edit'); await shows('This asana is not on this device.'); } },
];

const openBuilder = async (): Promise<void> => {
  await openFlow('/edit');
  await drawn('.builder-section');
};

const selectOne = async (): Promise<void> => {
  await openBuilder();
  await button('Select').click();
  await page.locator('.builder-section .check-row').first().click();
  await shows('1 selected');
};

const openMore = async (): Promise<void> => {
  await openStep('Tree Pose');
  await page.locator('summary', { hasText: 'More' }).click();
  await field('Note').waitFor();
};

const swapTree = async (): Promise<void> => {
  await openStep('Tree Pose');
  await button('Swap').click();
  await dialog().getByRole('listitem').first().waitFor();
};

const explainScope = async (): Promise<void> => {
  await openStep('My tree');
  await button('Only in this sheet').click();
  await dialog().waitFor();
};

const BUILDER: States = [
  { name: 'a new sheet', reach: async () => { await add(bareSheet('monday', 'Monday')); await open('#/sheet/monday/edit'); await shows('No asanas yet.'); } },
  { name: 'two sections', reach: openBuilder },
  { name: 'the settings of a section', reach: async () => { await openBuilder(); await sections().getByRole('button', { name: /^Standing/ }).click(); await field('Name of this section').waitFor(); } },
  { name: 'a step that is open', reach: () => openStep('Tree Pose') },
  { name: 'everything about a step', reach: openMore },
  { name: 'a step that lives in this sheet', reach: () => openStep('My tree') },
  { name: 'what that means', reach: explainScope },
  { name: 'after it was kept', reach: async () => { await explainScope(); await button('Save to my asanas').click(); await shows('is in My work now.'); } },
  { name: 'nothing selected yet', reach: async () => { await openBuilder(); await button('Select').click(); await shows('0 selected'); } },
  { name: 'a step selected', reach: selectOne },
  { name: 'the section for the selected', reach: async () => { await selectOne(); await button('Move to section').click(); await dialog().waitFor(); } },
  { name: 'after a step was removed', reach: async () => { await openMore(); await button('Remove').click(); await shows('is removed.'); } },
  { name: 'another asana for a step', reach: swapTree },
  { name: 'no other asana found', reach: async () => { await swapTree(); await dialog().getByRole('searchbox').fill('xylophone'); await dialog().getByText('No asana has this name.').waitFor(); } },
  { name: 'a sheet that is not here', reach: async () => { await open('#/sheet/nobody/edit'); await shows('This sheet is not on this device.'); } },
];

const openPicker = async (): Promise<void> => {
  await openFlow('/edit/add');
  await drawn('.pick');
};

const openInsert = async (): Promise<void> => {
  await add(bareSheet('monday', 'Monday'));
  await openFlow('/edit/insert');
  await dialog().getByRole('button', { name: 'Hatha Beginner Flow', exact: true }).waitFor();
};

const openParts = async (name: string): Promise<void> => {
  await openInsert();
  await dialog().getByRole('button', { name, exact: true }).click();
  await field('The whole sheet').waitFor();
};

export const WORK = {
  'asana-editor': EDITOR,
  'sheet-builder': BUILDER,
  'sheet-add': [
    { name: 'the Library', reach: openPicker },
    { name: 'after one was added', reach: async () => { await openPicker(); await pick('Crow Pose'); } },
    { name: 'nothing found', reach: async () => { await openPicker(); await search('crwo'); await shows('Did you mean'); } },
  ],
  'sheet-insert': [
    { name: 'the sheets', reach: async () => { await openInsert(); await drawn('.object-cover'); } },
    { name: 'the parts of one', reach: async () => { await openParts('Hatha Beginner Flow'); await drawn('.part .object-cover'); } },
    { name: 'some of them ticked', reach: async () => { await openParts('Hatha Beginner Flow'); await dialog().locator('.part .object-rows .check-row').first().click(); await dialog().getByText('1 section with 1 asana chosen.').waitFor(); } },
    { name: 'a sheet without a step', reach: async () => { await openParts('Monday'); await dialog().getByText('No asanas yet.').waitFor(); } },
  ],
  'sheet-asana': [
    { name: 'the asana of a step', reach: async () => { await openFlow('/edit/asana/1-3'); await title('My tree').waitFor(); await drawn('.editor-stage'); } },
    { name: 'no step at this place', reach: async () => { await openFlow('/edit/asana/9-9'); await shows('This sheet has no step at this place.'); } },
  ],
  'sheet-edit-share': [{ name: 'over the builder', reach: async () => { await openFlow('/edit/share'); await field('Include notes').waitFor(); } }],
} satisfies Partial<Record<Route['page'], States>>;
