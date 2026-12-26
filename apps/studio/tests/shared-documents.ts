import { bundledLibrary } from '../src/engine/library.js';
import type { Source } from '../src/engine/work.js';
import { contentHash, packSheet, serializePose, serializeSheet, type SheetSpecInput } from '@franzenzenhofer/asanakit-engine';
import { bundledText, variationText } from './store-documents.js';

/** What somebody may share, as the store or the library hands it over. For the tests of links, in Node and in a browser. */

const library = bundledLibrary();

export const bundledSheets = (): Promise<readonly (readonly [string, Source])[]> => Promise.all([...library.sheets].map(async ([id, sheet]) =>
  [id, { text: serializeSheet(await packSheet(sheet, 'pins', library)) }] as const));

/** A variation comes with the file of its base, as a screen has it. */
export const bundledAsanas = (): readonly (readonly [string, Source])[] => [...library.posesAsWritten.values()].map((pose) => {
  const base = 'extends' in pose && pose.extends !== undefined ? { base: bundledText(pose.extends.id) } : {};
  return [pose.id, { text: bundledText(pose.id), ...base }] as const;
});

/** One step with a note for each of these asanas. */
export const sheetWith = (poses: NonNullable<SheetSpecInput['poses']>): Source => ({
  text: serializeSheet({
    asanakit: 3, kind: 'sheet', id: 'large', name: 'Large', poses,
    sections: [{ name: 'All', steps: poses.map(({ id }) => ({ pose: id, note: 'Long and calm breaths, and a soft gaze' })) }],
  }),
});

const byLength = [...library.poses.values()].toSorted((a, b) => JSON.stringify(b).length - JSON.stringify(a).length);

/** A sheet of so many asanas, those with the longest files. No class has a hundred, and the library may have more. */
export const sheetOfLongest = (count: number): Source => sheetWith(byLength.slice(0, count));

/** The same with an asana of the teacher in every step, which has to travel whole. */
export const sheetOfOwn = (count: number): Source => sheetWith(byLength.slice(0, count).map((pose) => ({ ...pose, id: `${pose.id}-mine1` })));

/** An own asana that is a variation of one of the library, as the store keeps it. */
export const ownVariation = async (): Promise<Source> => {
  const pose = library.poses.get('tadasana');
  if (pose === undefined) throw new Error('the library has no tadasana');
  const base = serializePose(pose);
  return { text: variationText('low-mountain', 'Low mountain', { base: 'tadasana', hash: await contentHash(pose) }), base };
};
