import { describe, expect, it } from 'vitest';
import { recordOf } from '../../tests/records.js';
import { asanaHash, libraryHash, poseOf, poseText } from '../../tests/store-documents.js';
import { libraryPose } from '../engine/library.js';
import { writeWork, type WorkingDocuments } from '../engine/work.js';
import { sheetCopyOf, scopeAt } from './scope.js';

type Sheet = WorkingDocuments['sheet'];
type Entry = NonNullable<Sheet['poses']>[number];

const sheetWith = (poses: readonly Entry[], steps: readonly string[]): Sheet =>
  ({ asanakit: 3, kind: 'sheet', id: 'flow', name: 'Flow', poses: [...poses], sections: [{ name: 'One', steps: steps.map((pose) => ({ pose })) }] });

const FIRST = { section: 0, step: 0 };
const tree = libraryPose('vrksasana')?.pose ?? poseOf('');

const pinned = async (steps: readonly string[]): Promise<Sheet> =>
  sheetWith([{ id: 'vrksasana', hash: await libraryHash('vrksasana') as `sha256:${string}` }], steps);

const lowTree = async (): Promise<Entry> =>
  ({ id: 'low', name: 'Low tree', extends: { id: 'vrksasana', hash: await libraryHash('vrksasana') as `sha256:${string}` }, difficulty: 1 });

const NOBODY: ReadonlySet<string> = new Set();

describe('what is changed at a step', () => {
  it('is a copy of an asana of the Library, which keeps its name, because that is what the paper says', async () => {
    const { work: { document, base }, others } = await scopeAt(await pinned(['vrksasana']), FIRST, { pose: tree, bases: [], kept: NOBODY });
    expect(document.id).toMatch(/^tree-pose-[a-z2-9]{5}$/);
    expect(document.name).toBe('Tree Pose');
    expect(base?.pose.id).toBe('vrksasana');
    expect(await asanaHash(writeWork({ ...document, id: 'vrksasana' }))).toBe(await libraryHash('vrksasana'));
    expect(others).toEqual([]);
  });

  it('is a copy of one of My work: a variation of it, or another variation of what it was made from', async () => {
    const mine = poseOf(poseText('mine', 'Mine'));
    const copy = await scopeAt(sheetWith([mine], ['mine']), FIRST, { pose: mine, bases: [], kept: new Set(['mine']) });
    expect(copy.work).toMatchObject({ document: { name: 'Mine' }, base: { pose: { id: 'mine' }, hash: await asanaHash(poseText('mine', 'Mine')) } });
    const low = await scopeAt(sheetWith([await lowTree()], ['low']), FIRST, { pose: tree, bases: [], kept: new Set(['low']) });
    expect(low.work).toMatchObject({ document: { name: 'Low tree', derivedFrom: [{ id: 'low' }] }, base: { pose: { id: 'vrksasana' } } });
  });

  it('is the asana itself when no other place in the world has it', async () => {
    const { work } = await scopeAt(sheetWith([await lowTree()], ['low']), FIRST, { pose: tree, bases: [], kept: NOBODY });
    expect(work.document).toMatchObject({ id: 'low', name: 'Low tree' });
  });

  it('is a copy again when another step of the sheet shows it too: a change is for the step that was tapped', async () => {
    const { work, others } = await scopeAt(sheetWith([await lowTree()], ['low', 'low']), FIRST, { pose: tree, bases: [], kept: NOBODY });
    expect(work.document.id).not.toBe('low');
    expect(others).toEqual([{ section: 0, step: 1 }]);
  });
});

describe('"Save to my asanas"', () => {
  it('puts the asana into My work as the sheet has it, under the same id and with the same hash', async () => {
    const entry = await lowTree();
    const change = await sheetCopyOf(sheetWith([entry], ['low']), 'low', []);
    const stored = await recordOf(change);
    expect(stored).toMatchObject({ kind: 'pose', id: 'low', name: 'Low tree', origin: 'made-here' });
    expect(change.do).toBe('add');
    const { work } = await scopeAt(sheetWith([entry], ['low']), FIRST, { pose: tree, bases: [], kept: NOBODY });
    expect(stored.hash).toBe(await asanaHash(writeWork(work.document)));
  });

  it('has nothing to save of an asana that the sheet does not carry', async () => {
    await expect(sheetCopyOf(await pinned(['vrksasana']), 'vrksasana', [])).rejects.toThrow('"vrksasana" is not carried by the sheet "flow"');
  });
});
