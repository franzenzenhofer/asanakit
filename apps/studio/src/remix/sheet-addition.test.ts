import { describe, expect, it } from 'vitest';
import { libraryHash, mine, mixedSheetText, poseText, variationText } from '../../tests/store-documents.js';
import { libraryPose } from '../engine/library.js';
import { INITIAL_SETTINGS, type Settings } from '../engine/settings.js';
import { bundledAsana, ownAsana, type PickableAsana } from '../engine/sheet-edits.js';
import { prepare, recordAfter, type Change } from '../store/change.js';
import type { StoredObject } from '../store/record.js';
import { additionTo, withoutAddition } from './sheet-addition.js';

const initial = (): Promise<Settings> => Promise.resolve(INITIAL_SETTINGS);
const none = (): Promise<Settings> => Promise.reject(new Error('no settings'));

const TREE = poseText('tree', 'Tree');

const bundled = (id: string): PickableAsana => {
  const found = libraryPose(id);
  if (found === undefined) throw new Error(id);
  return bundledAsana(found);
};

/** What the store has after this change. */
const stored = async (change: Change): Promise<StoredObject> => {
  const [step] = await prepare([change], []);
  if (step?.do !== 'write') throw new Error('nothing is written');
  return recordAfter(step, step.was, '2026-12-26T08:00:00.000Z');
};

const TWO = 'asanakit: 3\nkind: sheet\nid: two\nname: Two\n# mine\nsections: [{ name: Standing, steps: [] }, { name: Floor, steps: [] }]\n';

describe('an asana for a sheet', () => {
  it('goes to the end of its last section, and Undo gives back every letter', async () => {
    const was = await stored({ do: 'add', ...mine(TWO) });
    const now = await stored(await additionTo(was, { asana: bundled('vrksasana'), camera: 'back' }, initial));
    expect(now.text).toMatch(/name: Floor\n\s+steps:\n\s+- { pose: vrksasana, side: both, camera: back }/);
    expect(now.earlierHashes).toEqual([was.hash]);
    const back = await stored(withoutAddition(was, now));
    expect([back.text, back.hash]).toEqual([was.text, was.hash]);
  });

  it('begins the first section of a sheet that has none', async () => {
    const was = await stored({ do: 'add', ...mine('asanakit: 3\nkind: sheet\nid: bare\nname: Bare\n') });
    expect((await stored(await additionTo(was, { asana: bundled('savasana') }, initial))).text).toMatch(/name: Practice\n\s+steps:\n\s+- { pose: savasana }/);
  });

  it('makes a new sheet when none is chosen, and Undo leaves nothing of it', async () => {
    const now = await stored(await additionTo(undefined, { asana: bundled('savasana') }, initial));
    expect(now).toMatchObject({ kind: 'sheet', name: 'New sheet', origin: 'made-here' });
    expect(now.text).toContain('- { pose: savasana }');
    expect(withoutAddition(undefined, now)).toEqual({ do: 'erase', was: now });
  });

  it('that is a variation brings its base along, beside those that the sheet has', async () => {
    const hash = (await stored({ do: 'add', ...mine(TREE) })).hash;
    const was = await stored({ do: 'add', ...mine(mixedSheetText({ pin: await libraryHash('tadasana'), base: hash })), bases: [TREE] });
    const palm = poseText('palm-tree', 'Palm tree', 40);
    const text = variationText('palm-low', 'Low palm', { base: 'palm-tree', hash: (await stored({ do: 'add', ...mine(palm) })).hash });
    const now = await stored(await additionTo(was, { asana: ownAsana({ text, base: palm, hash }) }, initial));
    expect(now.bases).toHaveLength(2);
    expect((await stored(withoutAddition(was, now))).bases).toEqual(was.bases);
  });

  it('takes the settings into a new sheet, and leaves those of a sheet that is there', async () => {
    const ruled = { style: 'blueprint', paper: 'letter', startSide: 'left' } as const;
    const { text } = await additionTo(undefined, { asana: bundled('savasana') }, () => Promise.resolve(ruled));
    expect(text).toContain('startSide: left');
    expect(text).toContain('style: blueprint');
    const was = await stored({ do: 'add', ...mine(TWO) });
    expect((await additionTo(was, { asana: bundled('savasana') }, () => Promise.resolve(ruled))).text).not.toMatch(/blueprint|startSide/);
  });

  it('needs the settings for a new sheet only', async () => {
    const was = await stored({ do: 'add', ...mine(TWO) });
    expect((await additionTo(was, { asana: bundled('savasana') }, none)).text).toContain('savasana');
    await expect(additionTo(undefined, { asana: bundled('savasana') }, none)).rejects.toThrow('no settings');
  });
});
