import { deflateRawSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import {
  contentHash, forkVariation, isPin, isVariation, layoutSheet, packSheet, parseSheet, renderSheetPages, resolveSheet, serializeSheet, setPins,
  type Packing, type PoseEntryInput, type PoseLibrary, type SheetSpecInput, type VariationSpec,
} from '@franzenzenhofer/asanakit-engine';

const library = bundledLibrary();

const isWhole = (entry: PoseEntryInput): boolean => !isPin(entry) && !isVariation(entry);

const NOTHING: PoseLibrary = { poses: new Map(), posesAsWritten: new Map() };

const written = async (sheet: SheetSpecInput, packing: Packing): Promise<string> => serializeSheet(await packSheet(sheet, packing, library));

/** Characters of the whole link, in the one form of `docs/concept/studio.md`. */
const linkLength = (text: string): number =>
  `https://asanakit.franzai.com/#/i/1.${deflateRawSync(text).toString('base64url')}`.length;

const primary = library.sheets.get('ashtanga-primary');
if (primary === undefined) throw new Error('the Primary sheet is gone');

describe('a bundled sheet', () => {
  it.each([...library.sheets])('%s has one hash in both packings, and prints the same from both', async (_, sheet) => {
    const [pins, full] = [parseSheet(await written(sheet, 'pins')), parseSheet(await written(sheet, 'full'))];
    expect(pins.poses.every(isPin)).toBe(true);
    expect(full.poses.every(isWhole)).toBe(true);
    expect(await contentHash(pins)).toBe(await contentHash(full));
    // The file alone, on a device that has no library at all, and the link on one that has.
    const [alone, withLibrary] = [(await resolveSheet(full, NOTHING)).sheet, (await resolveSheet(pins, library)).sheet];
    expect(renderSheetPages(layoutSheet(alone))).toEqual(renderSheetPages(layoutSheet(withLibrary)));
  });
});

describe('the size of a sheet', () => {
  /** Of the concept: longer links do not survive every messenger. */
  const LINK_BUDGET = 8000;
  /** Of the concept: what a stored short link takes. The reader itself has no limit. */
  const FILE_BUDGET = 250_000;

  it('in a link of the Primary sheet is below the budget with pins, and above it with everything', async () => {
    expect(linkLength(await written(primary, 'pins'))).toBeLessThan(LINK_BUDGET);
    expect(linkLength(await written(primary, 'full'))).toBeGreaterThan(LINK_BUDGET);
  });

  /** One step with a note for each of these poses. */
  const sheetWith = (poses: NonNullable<SheetSpecInput['poses']>): SheetSpecInput => ({
    asanakit: 4, kind: 'sheet', id: 'large', name: 'Large', poses,
    sections: [{ name: 'All', steps: poses.map(({ id }) => ({ pose: id, note: 'Long and calm breaths, and a soft gaze' })) }],
  });

  it('in a file is below the budget also for the 60 longest asanas, all of them variations of a teacher', async () => {
    const variations = new Set([...library.posesAsWritten.values()].filter(isVariation).map(({ id }) => id));
    const bases = [...library.poses.values()].filter(({ id }) => !variations.has(id));
    const longest = bases.toSorted((a, b) => JSON.stringify(b).length - JSON.stringify(a).length).slice(0, 60);
    const own = await Promise.all(longest.map((base): Promise<VariationSpec> =>
      forkVariation({ asanakit: 4, kind: 'pose', id: base.id, name: base.name, extends: { id: base.id }, tags: ['own'] }, `${base.id}-mine`, base)));
    const sheet = sheetWith(own);
    const text = await written(sheet, 'full');
    expect(Buffer.byteLength(text)).toBeLessThan(FILE_BUDGET);
    const read = parseSheet(text);
    expect(read.poses).toHaveLength(60);
    expect(read.poses.every(isWhole)).toBe(true);
    expect(await contentHash(await packSheet(read, 'full', NOTHING))).toBe(await contentHash(read));
  });

  // No class has ninety, and the library has more. The longest hundred are 251 KB, since asanas on one leg also say which way their legs go.
  it('in a file is below the budget also with the 90 longest bundled asanas', async () => {
    const longest = [...library.poses.values()].toSorted((a, b) => JSON.stringify(b).length - JSON.stringify(a).length).slice(0, 90);
    const text = await written(sheetWith(longest), 'full');
    expect(Buffer.byteLength(text)).toBeLessThan(FILE_BUDGET);
    expect(parseSheet(text).poses).toHaveLength(90);
  });
});

it('a redrawn asana changes no sheet before somebody says yes', async () => {
  const pose = library.poses.get(primary.poses[0]?.id ?? '');
  if (pose === undefined) throw new Error('the Primary sheet begins with an asana of the library');
  const redrawn = { ...pose, cues: [...pose.cues, 'Look at the new drawing'] };
  const newer: PoseLibrary = {
    poses: new Map([...library.poses, [pose.id, redrawn]]), posesAsWritten: new Map([...library.posesAsWritten, [pose.id, redrawn]]), versions: [pose],
  };
  const before = await contentHash(primary);
  const pins = await packSheet(primary, 'pins', library);
  expect(await contentHash(await packSheet(pins, 'full', newer))).toBe(before);
  const accepted = await setPins(pins, [{ id: pose.id, as: 'pose', pose: redrawn }]);
  expect(await contentHash(accepted)).not.toBe(before);
  expect((await packSheet(accepted, 'full', newer)).poses[0]).toMatchObject({ id: pose.id, cues: redrawn.cues });
});
