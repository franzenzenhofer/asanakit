import { describe, expect, it } from 'vitest';
import { recordOf } from '../../tests/records.js';
import { libraryHash } from '../../tests/store-documents.js';
import type { WorkingDocuments } from '../engine/work.js';
import { sheetCopyOf } from './scope.js';

type Sheet = WorkingDocuments['sheet'];
type Entry = NonNullable<Sheet['poses']>[number];

const sheetWith = (poses: readonly Entry[], steps: readonly string[]): Sheet =>
  ({ asanakit: 4, kind: 'sheet', id: 'flow', name: 'Flow', poses: [...poses], sections: [{ name: 'One', steps: steps.map((pose) => ({ pose })) }] });

const pinned = async (steps: readonly string[]): Promise<Sheet> =>
  sheetWith([{ id: 'vrksasana', hash: await libraryHash('vrksasana') as `sha256:${string}` }], steps);

const lowTree = async (): Promise<Entry> =>
  ({ id: 'low', name: 'Low tree', extends: { id: 'vrksasana', hash: await libraryHash('vrksasana') as `sha256:${string}` }, difficulty: 1 });

describe('"Save to my asanas"', () => {
  it('puts the asana into My work as the sheet has it, under the same id', async () => {
    const entry = await lowTree();
    const change = await sheetCopyOf(sheetWith([entry], ['low']), 'low', []);
    const stored = await recordOf(change);
    expect(stored).toMatchObject({ kind: 'pose', id: 'low', name: 'Low tree', origin: 'made-here' });
    expect(change.do).toBe('add');
    expect(stored.text).toContain('difficulty: 1');
  });

  it('has nothing to save of an asana that the sheet does not carry', async () => {
    await expect(sheetCopyOf(await pinned(['vrksasana']), 'vrksasana', [])).rejects.toThrow('"vrksasana" is not carried by the sheet "flow"');
  });
});
