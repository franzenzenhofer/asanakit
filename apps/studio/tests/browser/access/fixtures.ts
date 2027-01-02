/** What the screens of the table need on the device, and the ways to them that several have in common. */
import type { Locator } from 'playwright';
import { packLink } from '../../../src/share/codec.js';
import type { Origin, StoredObject } from '../../../src/store/record.js';
import { draftOf } from '../../drafts.js';
import { olderAsana } from '../../older-asana.js';
import { bundledText, libraryHash, poseText, variationText } from '../../store-documents.js';
import { add, open, other, page, store, title } from '../builder-tab.js';
import { askDatabase } from '../store-tab.js';
import { secureStudio } from '../studio.js';

export const NOBODY_HAS = `sha256:${'0'.repeat(64)}`;

/** Files as a teacher drops them on the page. */
export const file = (...texts: readonly string[]): string => texts.join('---\n');

export const row = (name: string): Locator => page.locator('.object-row').filter({ hasText: name }).first();

export const dialog = (): Locator => page.getByRole('dialog');

export const tab = (name: string): Promise<void> => page.getByRole('tab', { name, exact: true }).click();

export const shows = (text: string): Promise<void> => page.getByText(text).first().waitFor();

export const search = (words: string): Promise<void> => page.getByRole('searchbox').fill(words);

/** A change of Tree Pose that nobody has saved. */
/** Begun just now, so it is what was touched last. */
export const addDraft = async (): Promise<void> => {
  const draft = await draftOf({ text: bundledText('vrksasana') }, 40, { isMine: false });
  await store.change([{ do: 'keep-draft', was: undefined, draft: { ...draft, changedAt: new Date().toISOString() } }]);
};

/** Until a figure is drawn in the element. */
export const drawn = (place: string): Promise<void> => page.locator(`${place} svg`).first().waitFor();

const pinned = async (...ids: readonly string[]): Promise<string> =>
  (await Promise.all(ids.map(async (id) => `  - { id: ${id}, hash: ${await libraryHash(id)} }\n`))).join('');

/** Two sections, and steps with everything that a step can say. My tree lives in this sheet alone. */
export const addFlow = async (): Promise<StoredObject> => add(`asanakit: 4
kind: sheet
id: flow
name: Tuesday beginners
description: For two people with sore wrists
derivedFrom: [{ id: hatha-beginner, name: Hatha Beginner Flow, hash: '${NOBODY_HAS}' }]
sections:
  - name: Standing
    repeat: 2
    steps:
      - { pose: tadasana, count: 5 }
      - { pose: vrksasana, side: both, count: 5, breath: exhale, note: Look at one point }
      - { pose: mine, count: 8 }
  - name: Floor
    steps:
      - { pose: savasana, seconds: 300 }
poses:
  - { id: mine, name: My tree, figure: { joints: { shinL: 10 } } }
${await pinned('tadasana', 'vrksasana', 'savasana')}`);

export const openFlow = async (below = ''): Promise<void> => {
  await addFlow();
  await open(`#/sheet/flow${below}`);
};

/** The builder with the flow, and this step of it open. */
export const openStep = async (name: string): Promise<void> => {
  await openFlow('/edit');
  await page.locator('.builder-section .object-name', { hasText: name }).click();
  await page.getByRole('group', { name, exact: true }).waitFor();
};

const LOW = `figure:
  aim:
    thighL: { azimuth: 90, elevation: -59 }
    shinL: { azimuth: 90, elevation: -59 }
    thighR: { azimuth: -90, elevation: -42 }
`;

/** A variation of Warrior II with a shorter stance. */
export const addShort = async (origin?: Origin): Promise<StoredObject> =>
  add(`${variationText('short', 'Short stance', { base: 'virabhadrasana-b', hash: await libraryHash('virabhadrasana-b') })}${LOW}`, origin);

/** A sheet that was made when the Library had another Plough Pose. */
export const addDay = async (origin?: Origin): Promise<StoredObject> => add(`asanakit: 4
kind: sheet
id: day
name: Day
sections: [{ name: One, steps: [{ pose: halasana }, { pose: tadasana }] }]
poses: [{ id: halasana, hash: '${olderAsana.hash}' }, { id: tadasana, hash: '${await libraryHash('tadasana')}' }]
`, origin);

/** My plough, made from that one. */
export const addPlough = async (): Promise<StoredObject> => (await store.change([{
  do: 'add', origin: 'made-here', bases: [olderAsana.text], text: variationText('plough', 'My plough', { base: olderAsana.id, hash: olderAsana.hash }),
}]))[0];

/** A step of it has a drawing that nobody has. */
export const addGap = (): Promise<StoredObject> => add(`asanakit: 4
kind: sheet
id: gap
name: Gap
sections: [{ name: One, steps: [{ pose: tadasana }, { pose: palm }] }]
poses: [{ id: tadasana, hash: '${NOBODY_HAS}' }, { id: palm, name: Palm }]
`);

/** My tree, and two sheets that show it. */
export const addSpread = async (): Promise<void> => {
  await add(poseText('mine', 'My tree'));
  for (const [id, name] of [['monday', 'Monday'], ['friday', 'Friday']] as const) {
    await add(`asanakit: 4\nkind: sheet\nid: ${id}\nname: ${name}\nsections: [{ name: One, steps: [{ pose: mine }] }]\nposes: [{ id: mine, name: My tree, figure: { joints: { shinL: 10 } } }]\n`);
  }
};

/** The record says format 3 now, which nobody can read. */
export const damage = (object: StoredObject): Promise<unknown> =>
  askDatabase(other, 'put', { ...object, text: object.text.replace('asanakit: 4', 'asanakit: 3') });

export const openLink = async (text: string): Promise<void> => {
  const packed = await packLink({ text }, `${secureStudio()}/`);
  if ('fault' in packed) throw new Error(packed.fault.code);
  await page.goto(packed.link);
};

export const openFile = async (text: string): Promise<void> => {
  await open('#/import');
  await title('Import').waitFor();
  await page.locator('input[type="file"]').setInputFiles({ name: 'course.asanakit.yaml', mimeType: 'text/plain', buffer: Buffer.from(text) });
};
