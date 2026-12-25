import { describe, expect, it } from 'vitest';
import { faultOf, mine, poseText, sheetText, variationText } from '../../tests/store-documents.js';
import { prepare, recordAfter, type Draft } from './change.js';
import type { StoredObject } from './record.js';

const NOW = '2026-12-25T18:30:00.000Z';

/** The record of this draft, made from the one before it. */
const recordOf = async (draft: Draft, before?: StoredObject): Promise<StoredObject> => {
  const [step] = await prepare([before === undefined ? { do: 'add', ...draft } : { do: 'replace', was: before, ...draft }], []);
  if (step?.do !== 'write') throw new Error('a draft is always written');
  return recordAfter(step.content, before, NOW);
};

describe('the earlier hashes of a record', () => {
  it('do not hold the present one, not even when a content comes back', async () => {
    const first = await recordOf(mine(poseText('tree', 'Tree', 10)));
    const second = await recordOf(mine(poseText('tree', 'Tree', 20)), first);
    const back = await recordOf(mine(poseText('tree', 'Tree', 10)), second);
    expect([back.hash, back.earlierHashes]).toEqual([first.hash, [second.hash]]);
    const comment = await recordOf(mine(`# a comment\n${back.text}`), back);
    expect(comment.earlierHashes).toEqual([second.hash]);
  });

  it('begin with those a backup brings along', async () => {
    const old = await recordOf(mine(poseText('tree', 'Tree', 10)));
    const known = await recordOf(mine(poseText('other', 'Other')));
    const restored = await recordOf({ text: poseText('tree', 'Tree', 30), origin: 'received', earlierHashes: [known.hash, old.hash] }, old);
    expect(restored).toMatchObject({ earlierHashes: [known.hash, old.hash], origin: 'received' });
  });
});

describe('a change that is refused before the store is asked', () => {
  it('has a text with another id', async () => {
    const was = await recordOf(mine(poseText('tree', 'Tree')));
    expect(await faultOf(prepare([{ do: 'replace', was, ...mine(poseText('palm', 'Palm')) }], []))).toEqual({
      code: 'other-identity', object: { kind: 'pose', id: 'tree', name: 'Tree' }, received: { kind: 'pose', id: 'palm', name: 'Palm' },
    });
  });

  it('has a text that is no document, and says what is wrong and what it was meant for', async () => {
    const was = await recordOf(mine(poseText('tree', 'Tree')));
    expect(await faultOf(prepare([{ do: 'replace', was, ...mine(was.text.replace('asanakit: 3', 'asanakit: 2')) }], []))).toMatchObject({
      code: 'not-a-document', object: { id: 'tree' }, why: { code: 'format', problems: [{ code: 'wrong-version', received: 2 }] },
    });
  });

  it('has a sheet that does not carry every asana it names', async () => {
    expect(await faultOf(prepare([{ do: 'add', ...mine(sheetText('monday', 'Monday', ['tree'])) }], []))).toEqual({
      code: 'not-a-document', why: { code: 'poses-missing', name: 'Monday', poses: ['warrior'] },
    });
    expect((await recordOf(mine(sheetText('monday', 'Monday', ['tree', 'warrior'])))).kind).toBe('sheet');
  });

  it('has a sequence, which nobody can keep', async () => {
    const sequence = 'asanakit: 3\nkind: sequence\nid: flow\nname: Flow\nsections:\n  - name: One\n    steps:\n      - pose: tree\n';
    expect(await faultOf(prepare([{ do: 'add', ...mine(sequence) }], []))).toEqual({
      code: 'not-a-document', why: { code: 'kind-not-kept', received: 'sequence' },
    });
  });
});

it('a removal needs no preparation', async () => {
  const removal = { do: 'remove', was: await recordOf(mine(poseText('tree', 'Tree'))) } as const;
  expect((await prepare([removal], []))[0]).toBe(removal);
});

describe('a variation', () => {
  const treeText = poseText('tree', 'Tree', 10);
  const low = async (): Promise<string> => variationText('tree-low', 'Low tree', { base: 'tree', hash: (await recordOf(mine(treeText))).hash });

  it('takes its base from the same changes, whichever comes first', async () => {
    const steps = await prepare([{ do: 'add', ...mine(await low()) }, { do: 'add', ...mine(treeText) }], []);
    expect(steps).toMatchObject([{ content: { id: 'tree-low', base: treeText } }, { content: { id: 'tree' } }]);
    expect(steps[1]).not.toHaveProperty('content.base');
  });

  it('can be changed although its base is nowhere any more, because it kept it', async () => {
    const first = await recordOf({ ...mine(await low()), base: treeText });
    const second = await recordOf(mine(`${first.text}tags: [morning]\n`), first);
    expect(second).toMatchObject({ base: treeText, earlierHashes: [first.hash] });
  });

  it('that becomes a whole asana keeps no base', async () => {
    const first = await recordOf({ ...mine(await low()), base: treeText });
    expect(await recordOf(mine(poseText('tree-low', 'Low tree')), first)).not.toHaveProperty('base');
  });

  it('is refused without its base, with what it was meant to replace', async () => {
    const was = await recordOf(mine(poseText('tree-low', 'Low tree')));
    expect(await faultOf(prepare([{ do: 'replace', was, ...mine(await low()) }], []))).toEqual({
      code: 'not-a-document', object: { kind: 'pose', id: 'tree-low', name: 'Low tree' }, why: { code: 'base-missing', name: 'Low tree', base: 'tree' },
    });
  });
});
