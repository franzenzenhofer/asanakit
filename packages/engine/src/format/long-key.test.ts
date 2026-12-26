import { expect, it } from 'vitest';
import { parsePose, serializePose } from './index.js';

const POSE = 'asanakit: 3\nkind: pose\nid: tree\nname: Tree\n';

/** YAML reads a key without a question mark before it only up to 1,024 characters. */
it.each([1021, 1022, 1023, 5000])('a key of another program can be written again when it has %i letters behind its x-', (length) => {
  for (const key of [`x-${'a'.repeat(length)}`, `x-"${'b'.repeat(length)}`, `x-${'c: '.repeat(length / 3)}\n#`]) {
    const value = { [key]: [1, { [key]: 'two\nlines' }] };
    const pose = parsePose(JSON.stringify({ asanakit: 3, kind: 'pose', id: 'tree', name: 'Tree', figure: { joints: { shinL: { flex: 1, [key]: value } } }, [key]: value }));
    const text = serializePose(pose);
    expect(parsePose(text)).toEqual(pose);
    expect(serializePose(parsePose(text))).toBe(text);
  }
});

it('a long key with its question mark is read', () => {
  const key = `x-${'a'.repeat(1023)}`;
  expect(parsePose(`${POSE}? ${key}\n: 1\n`)).toMatchObject({ [key]: 1 });
});
