import { describe, expect, it } from 'vitest';
import { poseText, sheetText } from '../../tests/store-documents.js';
import { checkedCollection } from '../engine/documents.js';
import type { Source } from '../engine/work.js';
import { prepareCollection } from './collection-parcel.js';
import { readFile } from './given.js';

const COURSE = checkedCollection('asanakit: 3\nkind: collection\nid: course\nname: "Tuesday: course"\nitems: [{ kind: sheet, id: monday }]\n');
const finding = (text: string) => (): Promise<Source> => Promise.resolve({ text });

describe('a collection to hand over', () => {
  it('is a file that is named after it, and that Import reads', async () => {
    const parcels = await prepareCollection(COURSE, finding(sheetText('monday', 'Monday', ['tree', 'warrior'])));
    if ('fault' in parcels) throw new Error(parcels.fault.code);
    const { whole: { file }, withoutNotes, missing } = parcels;
    expect(file.name).toBe('Tuesday course.asanakit.yaml');
    expect([withoutNotes, missing]).toEqual([undefined, []]);
    const given = await readFile(new Blob([file.text]));
    expect('several' in given && given.several.documents.map(({ kind, id }) => `${kind} ${id}`)).toEqual(['collection course', 'sheet monday']);
  });

  it('has a second file when there are notes', async () => {
    const parcels = await prepareCollection(COURSE, finding(sheetText('monday', 'Monday', ['tree', 'warrior']).replace('- pose: tree', '- { pose: tree, note: Slowly }')));
    if ('fault' in parcels) throw new Error(parcels.fault.code);
    expect(parcels.whole.file.text).toContain('Slowly');
    expect(parcels.withoutNotes?.file).toMatchObject({ name: 'Tuesday course.asanakit.yaml' });
    expect(parcels.withoutNotes?.file.text).not.toContain('Slowly');
  });

  it('is refused when it is larger than what Import takes, or needs a drawing that nobody has', async () => {
    const asanas = checkedCollection('asanakit: 3\nkind: collection\nid: course\nname: Course\nitems: [{ kind: pose, id: tree }]\n');
    expect(await prepareCollection(asanas, finding(`${poseText('tree', 'Tree')}description: ${'x'.repeat(3_000_000)}\n`))).toEqual({ fault: { code: 'file-too-large' } });
    const lost = sheetText('monday', 'Monday', []).replace('poses: []', `poses: [{ id: tree, hash: "sha256:${'0'.repeat(64)}" }, { id: warrior, name: Warrior }]`);
    expect(await prepareCollection(COURSE, finding(lost))).toEqual({ fault: { code: 'drawing-missing', names: ['Monday'] } });
  });
});
