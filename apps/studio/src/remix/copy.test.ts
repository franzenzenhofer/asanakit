import { describe, expect, it } from 'vitest';
import { bundledText, libraryHash, mine, poseText, sheetText } from '../../tests/store-documents.js';
import { readDocument } from '../engine/documents.js';
import { readWork, writeWork } from '../engine/work.js';
import { recordOf } from '../../tests/records.js';
import { librarySheet } from '../engine/library.js';
import { copiesOf, copyBeside, newId, newVariation, ownCopy, receivedCopy, seriesCopy } from './copy.js';

const FORMAT_ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;

describe('a new id', () => {
  it.each([
    ['Tuesday beginners', 'tuesday-beginners'],
    ['Warrior II, short stance', 'warrior-ii-short-stance'],
    ['  Vīrabhadrāsana (B) ', 'virabhadrasana-b'],
    ['Дерево', 'my-own'],
    [`${'long '.repeat(30)}`, 'long-long-long-long-long-long-long-long'],
  ])('for "%s" begins with the name', (name, start) => {
    const id = newId(name);
    expect(id.slice(0, -6)).toBe(start);
    expect(id.slice(-6)).toMatch(/^-[a-z2-9]{5}$/);
    expect(id).toMatch(FORMAT_ID);
  });

  // Of 33.5 million endings: twenty equal names meet the same one twice in 1 of 170,000 runs, a thousand would in 1 of 70.
  it('is another one every time', () => {
    expect(new Set(Array.from({ length: 20 }, () => newId('Tree'))).size).toBe(20);
  });
});

describe('a copy of the teacher', () => {
  it('of an asana is a variation with a name that says so', async () => {
    const { document, text } = await ownCopy(await readWork('pose', { text: bundledText('tadasana') }));
    expect(document.name).toMatch(/, variation$/);
    expect(document.id).toMatch(/-variation-[a-z2-9]{5}$/);
    expect(readDocument(text)).toMatchObject({ document: { id: document.id, name: document.name, extends: { id: 'tadasana' } } });
  });

  it('has an id for ever: two of one name are two, and a new name changes none', async () => {
    const mountain = await readWork('pose', { text: bundledText('tadasana') });
    const [one, other] = [await ownCopy(mountain), await ownCopy(mountain)];
    expect(one.document.name).toBe(other.document.name);
    expect(one.document.id).not.toBe(other.document.id);
    const renamed = readDocument(writeWork({ ...one.document, name: 'Standing tall' }, one.base));
    expect(renamed).toEqual({ document: { asanakit: 4, kind: 'pose', id: one.document.id, name: 'Standing tall', extends: { id: 'tadasana', hash: await libraryHash('tadasana') } } });
  });

  it('of a variation is one of the same base, and "variation" is not said twice', async () => {
    const tree = poseText('tree', 'Tree');
    const first = await ownCopy(await readWork('pose', { text: tree }));
    const second = await ownCopy(first);
    expect([second.document.name, second.base]).toEqual(['Tree, variation', first.base]);
    expect(second.document.id).not.toBe(first.document.id);
    expect(second.document.derivedFrom?.map(({ id }) => id)).toEqual([first.document.id]);
  });

  it('of a sheet keeps the title that is printed on it', async () => {
    const { document } = await ownCopy(await readWork('sheet', { text: sheetText('monday', 'Monday', ['tree', 'warrior']) }));
    expect(document).toMatchObject({ name: 'Monday', derivedFrom: [{ id: 'monday' }] });
    expect(document.id).toMatch(/^monday-[a-z2-9]{5}$/);
  });
});

it('what is kept beside another version says so once', async () => {
  const first = await receivedCopy(await readWork('sheet', { text: sheetText('monday', 'Monday', ['tree', 'warrior']) }));
  const second = await receivedCopy(first);
  expect([first, second].map(({ document: { name } }) => name)).toEqual(['Monday (received)', 'Monday (received)']);
  expect(second.document.id).not.toBe(first.document.id);
});

it('work that is kept beside its parent becomes another object in every state, and names the parent', async () => {
  const tree = await readWork('pose', { text: poseText('tree', 'Tree') });
  const beside = await copyBeside(tree);
  const [first, renamed] = [tree.document, { ...tree.document, name: 'Tall tree' }].map(beside);
  expect(first).toMatchObject({ name: 'Tree (copy)', figure: tree.document.figure, derivedFrom: [{ id: 'tree', name: 'Tree' }] });
  expect(first?.id).toMatch(/^tree-copy-[a-z2-9]{5}$/);
  expect(renamed).toEqual({ ...first, name: 'Tall tree (copy)' });
});

it('a new variation has the name of its original, and nothing added to it', async () => {
  const { document, base } = await newVariation(await readWork('pose', { text: bundledText('tadasana') }));
  expect([document.name, base?.pose.id]).toEqual(['Mountain Pose', 'tadasana']);
  expect(document.id).toMatch(/^mountain-pose-[a-z2-9]{5}$/);
});

describe('a copy of a series', () => {
  const series = async (): ReturnType<typeof seriesCopy> => readWork('sheet', librarySheet('surya-namaskara-a') ?? { text: '' });

  it('says whose it is and of what, and the next one has a number', async () => {
    const original = await series();
    const { name } = original.document;
    const first = await seriesCopy(original, ['Monday']);
    expect(first.document).toMatchObject({ name: `Your copy of ${name}`, derivedFrom: [{ id: 'surya-namaskara-a', name }] });
    expect((await seriesCopy(original, [first.document.name])).document.name).toBe(`Your copy of ${name} 2`);
    expect((await seriesCopy(first, [])).document.name).toBe(first.document.name);
  });

  it('is found by what it was made from, under any name, and only among the own ones', async () => {
    const copy = await seriesCopy(await series(), []);
    const renamed = await recordOf(mine(writeWork({ ...copy.document, name: 'Mysore' })), '2027-01-01T08:00:00.000Z');
    const later = await recordOf(mine((await seriesCopy(copy, [])).text), '2027-01-01T09:00:00.000Z');
    const hers = await recordOf({ text: copy.text, origin: 'received' });
    const other = await recordOf(mine(sheetText('monday', 'Monday', ['tree', 'warrior'])));
    expect(copiesOf([renamed, hers, other, later], 'surya-namaskara-a')).toEqual([later, renamed]);
  });
});
