import { expect, it } from 'vitest';
import { dropUnfinished, keepUnfinished, moveUnfinished, someUnfinished, unfinishedAt, type WorkAddress } from './unfinished.js';

const draft = { text: 'asanakit: 3', beside: 'asanakit: 3\nid: tree', id: 'tree', name: 'Tree' };
const tree: WorkAddress = { kind: 'pose', id: 'tree' };
const inFlow: WorkAddress = { kind: 'sheet', id: 'flow', asana: 'tree' };

it('keeps a text for its own work and for no other, until it is dropped', () => {
  expect(someUnfinished()).toBeUndefined();
  keepUnfinished(inFlow, draft);
  expect(unfinishedAt({ ...inFlow })).toEqual(draft);
  expect([tree, { ...inFlow, id: 'other' }, { ...inFlow, asana: 'crow' }].map(unfinishedAt)).toEqual([undefined, undefined, undefined]);
  expect(someUnfinished()).toEqual({ at: inFlow, draft });
  dropUnfinished(inFlow);
  expect(someUnfinished()).toBeUndefined();
});

it('takes a text along to another address, and work without one takes nothing away', () => {
  keepUnfinished(tree, draft);
  moveUnfinished(tree, { ...tree });
  expect(unfinishedAt(tree)).toEqual(draft);
  const copy = { ...tree, id: 'tree-2' };
  moveUnfinished(tree, copy);
  moveUnfinished(tree, copy);
  expect([unfinishedAt(tree), unfinishedAt(copy)]).toEqual([undefined, draft]);
  dropUnfinished(copy);
});
