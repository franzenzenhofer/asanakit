import { describe, expect, it } from 'vitest';
import { asanaHash, bundledText, libraryHash, poseText, sheetText, variationText } from '../../tests/store-documents.js';
import { originalOf, picturedAsana, trailOf } from './origin.js';

const HASH = `sha256:${'a'.repeat(64)}`;
const trail = (...names: readonly string[]): string =>
  `derivedFrom: [${names.map((name) => `{ id: ${name.toLowerCase()}, name: ${name}, hash: '${HASH}' }`).join(', ')}]\n`;
const names = (source: Parameters<typeof trailOf>[0]): string[] => trailOf(source).map(({ name }) => name);

const TREE = `${poseText('tree', 'Tree')}by: Ada\n`;
const LOW = variationText('low', 'Low tree', { base: 'tree', hash: await asanaHash(TREE) });

describe('the trail', () => {
  it('of a whole asana and of a sheet is what they say, the nearest first', () => {
    expect(names({ text: `${poseText('mine', 'Mine')}${trail('Near', 'Far')}` })).toEqual(['Near', 'Far']);
    expect(names({ text: `${sheetText('mine', 'Mine', ['tree', 'warrior'])}${trail('Near', 'Far')}` })).toEqual(['Near', 'Far']);
  });

  it('is empty for what was made from nothing', () => {
    expect(trailOf({ text: poseText('mine', 'Mine') })).toEqual([]);
    expect(trailOf({ text: sheetText('mine', 'Mine', ['tree', 'warrior']) })).toEqual([]);
  });

  it('of a variation ends with the asana it says the difference from', () => {
    expect(trailOf({ text: LOW, base: TREE })).toEqual([{ id: 'tree', name: 'Tree', by: 'Ada' }]);
    expect(names({ text: `${LOW}${trail('Lower')}`, base: TREE })).toEqual(['Lower', 'Tree']);
    expect(names({ text: `${LOW}${trail('Lower')}`, base: `${TREE}${trail('Seed')}` })).toEqual(['Lower', 'Tree', 'Seed']);
  });

  it('names that asana once', () => {
    expect(names({ text: `${LOW}${trail('Tree', 'Seed')}`, base: TREE })).toEqual(['Tree', 'Seed']);
  });
});

describe('the original', () => {
  const nobody = (): Promise<undefined> => Promise.reject(new Error('nobody has to be asked'));

  it('of a variation is its base, which it brings along', async () => {
    expect(await originalOf({ text: `${LOW}${trail('Lower')}`, base: TREE }, nobody)).toEqual({ text: TREE });
  });

  it('of a sheet and of a whole asana is the nearest parent, in exactly the version they name', async () => {
    const found = { text: bundledText('tadasana') };
    const asked: string[] = [];
    const text = `${poseText('mine', 'Mine')}derivedFrom: [{ id: tadasana, name: Mountain, hash: '${await libraryHash('tadasana')}' }, { id: far, name: Far, hash: '${HASH}' }]\n`;
    expect(await originalOf({ text }, ({ id, hash }) => {
      asked.push(id, hash);
      return Promise.resolve(found);
    })).toBe(found);
    expect(asked).toEqual(['tadasana', await libraryHash('tadasana')]);
  });

  it('is none for what was made from nothing', async () => {
    expect(await originalOf({ text: poseText('mine', 'Mine') }, nobody)).toBeUndefined();
  });
});

it('an asana that is compared is whole, and has the hash of what it shows', async () => {
  expect(await picturedAsana({ text: TREE })).toMatchObject({ pose: { id: 'tree' }, object: { hash: await asanaHash(TREE) } });
  expect(await picturedAsana({ text: LOW, base: TREE })).toMatchObject({ pose: { id: 'low', difficulty: 1, figure: { joints: { shinL: 10 } } }, from: 'Tree' });
});
