import { describe, expect, it } from 'vitest';
import { draftOf } from '../../tests/drafts.js';
import { recordOf } from '../../tests/records.js';
import { daySheet, stance, STANCE } from '../../tests/save-documents.js';
import { bundledText, mine, variationText } from '../../tests/store-documents.js';
import { libraryPose } from '../engine/library.js';
import { sheetsShowing } from '../engine/membership.js';
import { INITIAL_SETTINGS } from '../engine/settings.js';
import { readWork, type Work } from '../engine/work.js';
import { prepare, recordAfter, type StoreChange } from '../store/change.js';
import type { StoredObject } from '../store/record.js';
import { seriesCopy } from './copy.js';
import { generalSheet } from './general.js';
import { newSheet } from './new-sheet.js';
import { planSave, undoSave, type SavePlan } from './save.js';
import { firstTicks, isSaved, ofDraft, ofLibrary, ofSource, saveList, ticksAfter, type Savable, type SaveList } from './save-list.js';

const tree = (): Savable => {
  const found = libraryPose('vrksasana');
  if (found === undefined) throw new Error('no tree');
  return ofLibrary(found);
};

const sheet = async (id: string, steps: readonly string[], carried?: string): Promise<StoredObject> => recordOf(mine(await daySheet(id, steps, carried)));

/** What the store answers to these changes, by its own rules. */
const storedAfter = async (changes: readonly StoreChange[]): Promise<readonly (StoredObject | undefined)[]> =>
  (await prepare(changes, [])).map((step) => (step.do === 'write' ? recordAfter(step, step.was, '2027-01-01T10:00:00.000Z') : undefined));

const textOf = (plan: SavePlan, id: string): string => {
  const change = plan.changes.find((one) => 'text' in one && one.text.includes(`\nid: ${id}\n`));
  if (change === undefined || !('text' in change)) throw new Error(`nothing is stored for ${id}`);
  return change.text;
};

const stepsOf = (text: string): readonly string[] => [...text.matchAll(/- \{ (pose: .*) \}/g)].map(([, step]) => step ?? '');

const rowsOf = (list: SaveList): readonly unknown[] => list.sheets.map(({ rows }) => rows.map(({ does, name, places, hasNote }) => [does, name, places.map(({ step }) => step), hasNote]));

const keys = (list: SaveList, ...ids: readonly string[]): ReadonlySet<string> => new Set(list.sheets.filter(({ id }) => ids.includes(id)).flatMap(({ rows }) => rows.map(({ key }) => key)));

describe('an asana of the Library', () => {
  it('goes to General with one tap, which is made for it, and nothing else is stored', async () => {
    const list = await saveList(tree(), [generalSheet(INITIAL_SETTINGS), await sheet('tuesday', ['pose: savasana'])]);
    expect(isSaved(list)).toBe(false);
    const plan = await planSave(list, firstTicks(list));
    expect(plan).toMatchObject({ changes: [{ do: 'add' }], into: [{ id: 'general', name: 'General' }], outOf: [], asana: { id: 'vrksasana' } });
    const [general] = await storedAfter(plan.changes);
    expect(stepsOf(general?.text ?? '')).toEqual(['pose: vrksasana, side: both']);
    expect(isSaved(await saveList(tree(), [general as StoredObject]))).toBe(true);
  });

  it('is ticked where it is, each step a line of its own, and only what is unticked goes', async () => {
    const was = await sheet('tuesday', ['pose: vrksasana, side: left', 'pose: savasana', 'pose: vrksasana, side: right, note: Look up']);
    const list = await saveList(tree(), [was, await sheet('sunday', ['pose: savasana'])]);
    expect(rowsOf(list)).toEqual([[['shows', 'Tree Pose', [0], false], ['shows', 'Tree Pose', [2], true]], [['adds', undefined, [], false]]]);
    const ticks = firstTicks(list);
    expect((await planSave(list, ticks)).changes).toEqual([]);
    const plan = await planSave(list, new Set([...ticks].slice(0, 1)));
    expect(stepsOf(textOf(plan, 'tuesday'))).toEqual(['pose: vrksasana, side: left', 'pose: savasana']);
    expect(plan.outOf).toEqual([]);
    const gone = await planSave(list, new Set());
    expect(gone).toMatchObject({ outOf: [{ id: 'tuesday' }], into: [] });
    expect(textOf(gone, 'tuesday')).not.toContain('vrksasana');
  });

  it('comes into a new sheet with the name that was typed, at the end of the last section', async () => {
    const list = await saveList(tree(), [generalSheet(INITIAL_SETTINGS), newSheet(INITIAL_SETTINGS, 'Evening')]);
    const plan = await planSave(list, keys(list, list.sheets[1]?.id ?? ''));
    expect(plan.into).toEqual([{ id: expect.stringMatching(/^evening-/) as string, name: 'Evening' }]);
    expect(plan.changes).toHaveLength(1);
  });
});

describe('a copy of a series that is not stored yet', () => {
  const copyOf = async (id: string, steps: readonly string[]): Promise<Work<'sheet'>> => seriesCopy(await readWork('sheet', await sheet(id, steps)), []);

  it('has the asana already, so it is not saved there, and the tick makes the copy as it is', async () => {
    const copy = await copyOf('sun', ['pose: vrksasana, side: left', 'pose: savasana', 'pose: vrksasana, side: right, note: Look up']);
    const list = await saveList(tree(), [generalSheet(INITIAL_SETTINGS), copy]);
    expect(isSaved(list)).toBe(false);
    expect(rowsOf(list)[1]).toEqual([['brings', 'Tree Pose', [0, 2], false]]);
    const plan = await planSave(list, keys(list, copy.document.id));
    expect(plan).toMatchObject({ changes: [{ do: 'add' }], into: [{ name: 'Your copy of sun' }], outOf: [] });
    expect(stepsOf(textOf(plan, copy.document.id))).toHaveLength(3);
    expect((await planSave(list, new Set())).changes).toEqual([]);
  });

  it('gets a variation in the place of its original', async () => {
    const copy = await copyOf('sun', ['pose: vrksasana, side: left', 'pose: savasana']);
    const draft = await draftOf({ text: bundledText('vrksasana') }, 40, { isMine: false });
    const list = await saveList(await ofDraft(draft, undefined), [copy]);
    expect(rowsOf(list)).toEqual([[['replaces', 'Tree Pose', [0], false]]]);
  });
});

describe('an older drawing of the Library in a sheet', () => {
  it('is one row for all its steps, and the new one takes the place of all of them', async () => {
    const now = await daySheet('tuesday', ['pose: vrksasana, side: left', 'pose: savasana', 'pose: vrksasana, side: right, note: Look up']);
    const was = await recordOf(mine(now.replace(tree().asana.hash, `sha256:${'0'.repeat(64)}`)));
    const list = await saveList(tree(), [was]);
    expect(rowsOf(list)).toEqual([[['replaces', 'Tree Pose', [0, 2], true]]]);
    const plan = await planSave(list, keys(list, 'tuesday'));
    expect(plan.asana.id).toBe('vrksasana');
    expect(textOf(plan, 'tuesday')).toContain(tree().asana.hash);
    expect(textOf(plan, 'tuesday')).not.toContain('000000');
  });
});

it('a sheet that says nothing of sections gets its first one', async () => {
  const list = await saveList(tree(), [await recordOf(mine('asanakit: 4\nkind: sheet\nid: bare\nname: Bare\n'))]);
  expect(textOf(await planSave(list, keys(list, 'bare')), 'bare')).toContain('pose: vrksasana');
});

it('only an asana can be saved into a sheet', async () => {
  await expect(ofSource({ text: await daySheet('tuesday', ['pose: savasana']) }, { origin: 'made-here', stored: undefined })).rejects.toThrow('"tuesday" is no asana');
});

describe('a variation that is changed', () => {
  const original = stance(10);

  it('at one step of one sheet changes that step, while another step and two more sheets keep what they have', async () => {
    const stored = await recordOf(mine(original));
    const sheets = [await sheet('tuesday', [STANCE]), await sheet('thursday', [STANCE]), await sheet('workshop', [`${STANCE}, note: One`, 'pose: savasana', `${STANCE}, note: Two, label: Easy`])];
    const at = { sheet: 'workshop', place: { section: 0, step: 2 } };
    const list = await saveList(await ofDraft(await draftOf({ text: original }, 40, { isMine: true, at }), stored), sheets);
    const plan = await planSave(list, firstTicks(list));
    expect(plan.changes.map((change) => change.do)).toEqual(['add', 'replace', 'end-draft']);
    expect(plan.asana.id).not.toBe('stance-k7q2m');
    expect(plan.asana.id).toMatch(/^short-stance-/);
    const after = textOf(plan, 'workshop');
    expect(stepsOf(after)).toEqual([`${STANCE}, note: One`, 'pose: savasana', `pose: ${plan.asana.id}, label: Easy, note: Two`]);
    expect(after).toContain('shinL: 10');
    expect(after).toContain('shinL: 40');
    const [variation, workshop] = await storedAfter(plan.changes);
    expect(variation).toMatchObject({ id: plan.asana.id, name: 'Short stance', hash: plan.asana.hash });
    expect(variation?.text).toContain(`derivedFrom:\n  - id: stance-k7q2m\n    name: Short stance\n    hash: ${stored.hash}`);
    expect(await sheetsShowing([...sheets.slice(0, 2), workshop as StoredObject], plan.asana)).toEqual([workshop]);
  });

  it('keeps its id where every step of a ticked sheet gets the new one, and the other sheets keep the old one', async () => {
    const stored = await recordOf(mine(original));
    const sheets = [await sheet('tuesday', [STANCE, STANCE]), await sheet('thursday', [STANCE])];
    const list = await saveList(await ofDraft(await draftOf({ text: original }, 40, { isMine: true }), stored), sheets);
    const plan = await planSave(list, keys(list, 'tuesday'));
    expect(plan.asana.id).toBe('stance-k7q2m');
    expect(plan.changes).toMatchObject([{ do: 'replace', was: stored }, { do: 'replace', was: sheets[0] }, { do: 'end-draft' }]);
    expect(textOf(plan, 'tuesday')).not.toContain('shinL: 10');
  });

  it('is stored alone when nothing is ticked', async () => {
    const list = await saveList(await ofDraft(await draftOf({ text: bundledText('vrksasana') }, 40, { isMine: false }), undefined), [generalSheet(INITIAL_SETTINGS)]);
    const plan = await planSave(list, new Set());
    expect(plan.changes.map((change) => change.do)).toEqual(['add', 'end-draft']);
    expect((await storedAfter(plan.changes))[0]).toMatchObject({ kind: 'pose', name: 'Tree Pose', origin: 'made-here' });
  });

  it('takes the place of its original at the step it was opened from, and the other step keeps that', async () => {
    const was = await sheet('tuesday', ['pose: vrksasana, side: left, count: 5', 'pose: vrksasana, side: right']);
    const at = { sheet: 'tuesday', place: { section: 0, step: 0 } };
    const draft = await draftOf({ text: bundledText('vrksasana') }, 40, { isMine: false, at });
    const list = await saveList(await ofDraft(draft, undefined), [generalSheet(INITIAL_SETTINGS), was]);
    const plan = await planSave(list, firstTicks(list));
    expect(stepsOf(textOf(plan, 'tuesday'))).toEqual([`pose: ${plan.asana.id}, count: 5, side: left`, 'pose: vrksasana, side: right']);
    expect(plan.into).toEqual([{ id: 'tuesday', name: 'tuesday' }]);
    expect(await storedAfter(plan.changes)).toHaveLength(3);
  });

  it('is offered the place of its base also when its file names no origin', async () => {
    const base = bundledText('vrksasana');
    const low = { text: variationText('tree-low', 'Low tree', { base: 'vrksasana', hash: tree().asana.hash }), base };
    const savable = await ofSource(low, { origin: 'made-here', stored: undefined });
    expect(savable.originals).toEqual(['vrksasana']);
    expect(rowsOf(await saveList(savable, [await sheet('tuesday', ['pose: vrksasana'])]))).toEqual([[['replaces', 'Tree Pose', [0], false]]]);
  });

  it('opens with General ticked when the step is gone or belongs to nobody here', async () => {
    const at = { sheet: 'hatha', place: { section: 0, step: 0 } };
    const draft = await draftOf({ text: bundledText('vrksasana') }, 40, { isMine: false, at });
    const list = await saveList(await ofDraft(draft, undefined), [generalSheet(INITIAL_SETTINGS), await sheet('tuesday', ['pose: vrksasana'])]);
    expect([...firstTicks(list)]).toEqual(['general +']);
  });

  it('comes back into the list under its own id when only an unused old version was there', async () => {
    const text = (await daySheet('tuesday', ['pose: savasana', STANCE])).replace(`      - { ${STANCE} }\n`, '');
    const list = await saveList(await ofDraft(await draftOf({ text: original }, 40, { isMine: true }), await recordOf(mine(original))), [await recordOf(mine(text))]);
    const plan = await planSave(list, keys(list, 'tuesday'));
    expect(stepsOf(textOf(plan, 'tuesday'))).toEqual(['pose: savasana', STANCE]);
    expect(textOf(plan, 'tuesday')).not.toContain('shinL: 10');
  });
});

describe('a variation that was not changed', () => {
  it('in an older version goes as it is seen, and the latest one stays among the asanas', async () => {
    const [latest, old] = [await recordOf(mine(stance(60))), { text: stance(10) }];
    const list = await saveList(await ofSource(old, { origin: 'made-here', stored: latest }), [await sheet('tuesday', [STANCE]), await sheet('sunday', ['pose: savasana'])]);
    const plan = await planSave(list, new Set([...firstTicks(list), ...keys(list, 'sunday')]));
    expect(plan.changes).toMatchObject([{ do: 'replace', was: { id: 'sunday' } }]);
    expect(textOf(plan, 'sunday')).toContain('shinL: 10');
  });

  it('is stored when nobody but the sheet has it, so that taking it out does not lose it', async () => {
    const list = await saveList(await ofSource({ text: stance(10) }, { origin: 'made-here', stored: undefined }), [await sheet('tuesday', [STANCE])]);
    expect((await planSave(list, new Set())).changes).toMatchObject([{ do: 'add', text: stance(10) }, { do: 'replace' }]);
  });

  it('takes the place of another version at one of two steps as a variation of its own', async () => {
    const latest = await recordOf(mine(stance(60)));
    const list = await saveList(await ofSource(latest, { origin: 'made-here', stored: latest }), [await sheet('tuesday', [STANCE, `${STANCE}, note: Two`])]);
    const plan = await planSave(list, new Set([...keys(list, 'tuesday')].slice(1)));
    expect(plan.changes.map((change) => change.do)).toEqual(['add', 'replace']);
    expect(stepsOf(textOf(plan, 'tuesday'))).toEqual([STANCE, `pose: ${plan.asana.id}, note: Two`]);
  });

  it('that somebody else sent stays theirs', async () => {
    const list = await saveList(await ofSource({ text: stance(10) }, { origin: 'received', stored: undefined }), [generalSheet(INITIAL_SETTINGS)]);
    expect((await planSave(list, firstTicks(list))).changes).toMatchObject([{ do: 'add', origin: 'received' }, { do: 'add', origin: 'made-here' }]);
  });
});

it('a list that is read again keeps the ticks, and does not take the asana out of where another tab has put it', async () => {
  const [tuesday, sunday] = [await sheet('tuesday', ['pose: savasana']), await sheet('sunday', ['pose: savasana'])];
  const before = await saveList(tree(), [tuesday, sunday]);
  const now = await saveList(tree(), [tuesday, await sheet('sunday', ['pose: vrksasana', 'pose: savasana'])]);
  const ticks = ticksAfter(before, now, keys(before, 'tuesday'));
  expect((await planSave(now, ticks)).changes).toMatchObject([{ do: 'replace', was: tuesday }]);
});

describe('General collects', () => {
  const ticked = async (list: SaveList): Promise<SavePlan> => planSave(list, firstTicks(list));

  it('a variation comes beside its original there, and takes its place in another sheet', async () => {
    const draft = await draftOf({ text: bundledText('vrksasana') }, 40, { isMine: false });
    const sheets = await Promise.all([sheet('general', ['pose: vrksasana']), sheet('tuesday', ['pose: vrksasana'])]);
    const list = await saveList(await ofDraft(draft, undefined), sheets);
    expect(rowsOf(list)).toEqual([[['adds', undefined, [], false]], [['replaces', 'Tree Pose', [0], false]]]);
    const steps = stepsOf(textOf(await ticked(list), 'general'));
    expect(steps).toHaveLength(2);
    expect(steps[0]).toContain('vrksasana');
  });

  it('a newer version of the same variation takes the place of the older one there', async () => {
    const stored = await recordOf(mine(stance(10)));
    const draft = await draftOf({ text: stance(10) }, 40, { isMine: true });
    const list = await saveList(await ofDraft(draft, stored), [await sheet('general', ['pose: savasana', STANCE])]);
    expect(rowsOf(list)).toEqual([[['replaces', 'Short stance', [1], false]]]);
    const text = textOf(await ticked(list), 'general');
    expect(stepsOf(text)).toHaveLength(2);
    expect(text).toContain('shinL: 40');
  });
});

it('Undo is the way back in one step: the last change first, and the draft is there again', async () => {
  const stored = await recordOf(mine(stance(10)));
  const was = await sheet('tuesday', [STANCE]);
  const draft = await draftOf({ text: stance(10) }, 40, { isMine: true });
  const list = await saveList(await ofDraft(draft, stored), [generalSheet(INITIAL_SETTINGS), was]);
  const plan = await planSave(list, keys(list, 'general', 'tuesday'));
  const after = await storedAfter(plan.changes);
  expect(undoSave(plan, after)).toEqual([
    { do: 'keep-draft', was: undefined, draft }, { do: 'take-back', was: after[2], before: was }, { do: 'erase', was: after[1] },
    { do: 'take-back', was: after[0], before: stored },
  ]);
});
