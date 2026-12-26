import { describe, expect, it } from 'vitest';
import { bundledText, libraryHash, poseText, sheetText, variationText } from '../../tests/store-documents.js';
import { findWork, listWork } from './listed-work.js';

const TREE = `${poseText('tree-k7q2m', 'Tree')}sanskrit: Vṛkṣāsana\n`;

describe('what a list shows', () => {
  it('of an asana: its name and the whole pose', () => {
    const listed = listWork({ text: TREE });
    expect(listed).toMatchObject({ name: 'Tree', sanskrit: 'Vṛkṣāsana', pose: { figure: { joints: { shinL: 10 } } } });
    expect(listed).not.toHaveProperty('from');
  });

  it('of a variation: the pose put together with its base, whose name is the source', async () => {
    const text = variationText('mine', 'My mountain', { base: 'tadasana', hash: await libraryHash('tadasana') });
    expect(listWork({ text, base: bundledText('tadasana') })).toMatchObject({
      name: 'My mountain', from: 'Mountain Pose', fromId: 'tadasana', baseId: 'tadasana', pose: { name: 'My mountain', difficulty: 1, sanskrit: 'Tāḍāsana' },
    });
  });

  it('of a copy: the nearest parent as its source', () => {
    const trail = `derivedFrom:\n  - { id: near, name: Near, hash: 'sha256:${'a'.repeat(64)}' }\n  - { id: far, name: Far, hash: 'sha256:${'b'.repeat(64)}' }\n`;
    expect(listWork({ text: `${TREE}${trail}` })).toMatchObject({ from: 'Near', fromId: 'near', baseId: undefined });
    expect(listWork({ text: `${sheetText('monday', 'Monday', ['tree', 'warrior'])}${trail}` })).toMatchObject({ name: 'Monday', from: 'Near' });
  });
});

it('a list needs what the store has checked', () => {
  expect(() => listWork({ text: 'half a docu' })).toThrow('nobody can read');
  expect(() => listWork({ text: variationText('mine', 'Mine', { base: 'tadasana' }) })).toThrow('"mine" needs the text of its base "tadasana"');
});

describe('the search in the work of the teacher', () => {
  const works = [
    { text: TREE },
    { text: sheetText('tuesday-k7q2m', 'Tuesday beginners', ['tree', 'warrior']) },
    { text: sheetText('sao-paulo', 'Aula de São Paulo', ['tree', 'warrior']) },
  ].map((object) => listWork(object));
  const found = (query: string): string[] => findWork(query, works).map(({ name }) => name);

  it.each([
    ['vrikshasana', ['Tree']],
    ['tues', ['Tuesday beginners']],
    ['beginners tuesday', ['Tuesday beginners']],
    ['sao', ['Aula de São Paulo']],
    ['k7q2m', []],
    ['wheel', []],
  ])('"%s" finds %j', (query, names) => {
    expect(found(query)).toEqual(names);
  });

  it('without a word shows all, in their order', () => {
    expect(found(' ')).toEqual(['Tree', 'Tuesday beginners', 'Aula de São Paulo']);
  });
});

it('of a collection: its name and what it holds', () => {
  const text = 'asanakit: 3\nkind: collection\nid: course\nname: Course\nitems: [{ kind: pose, id: tree }]\n';
  expect(listWork({ text })).toMatchObject({ name: 'Course', items: [{ kind: 'pose', id: 'tree' }] });
});
