import { describe, expect, it } from 'vitest';
import { parsePose, type PoseSpec } from '../format/index.js';
import { carriedPoses, poseFinder, type PoseShelf } from './index.js';

const poseOf = (id: string, name: string): PoseSpec => parsePose(`{ asanakit: 3, kind: pose, id: ${id}, name: ${name} }`);

const own = new Map([['tree', poseOf('tree', 'My tree')], ['mine', poseOf('mine', 'Mine')]]);
const library = new Map([['tree', poseOf('tree', 'Tree')], ['mountain', poseOf('mountain', 'Mountain')]]);

describe('poseFinder', () => {
  it('looks in the own poses, then in the library', () => {
    const find = poseFinder({ own, library });
    expect(['tree', 'mountain', 'nowhere'].map((id) => find(id)?.name)).toEqual(['My tree', 'Mountain', undefined]);
    expect(poseFinder({ library })('tree')?.name).toBe('Tree');
  });

  it('does not go on to the library when an own pose cannot be read', () => {
    const broken: PoseShelf = { has: () => true, get: (id) => parsePose('asanakit: 1', id) };
    expect(() => poseFinder({ own: broken, library })('tree')).toThrow(/^tree: /);
  });

  it('reads each pose once', () => {
    const made: PoseShelf = { has: () => true, get: (id) => poseOf(id, 'New') };
    const find = poseFinder({ own: made });
    expect(find('x')).toBe(find('x'));
  });
});

describe('carriedPoses', () => {
  const find = carriedPoses({ poses: [
    { id: 'x', name: 'X' }, { id: 'pinned' }, { id: 'low', name: 'Low', extends: { id: 'x' } },
  ] });

  it('gives the same object for the same id, with defaults filled in', () => {
    expect(find('x')?.figure.grounded).toBe(true);
    expect(find('x')).toBe(find('x'));
  });

  it('has nothing for an entry that needs something from outside the sheet', () => {
    expect(['pinned', 'low', 'nowhere'].map(find)).toEqual([undefined, undefined, undefined]);
  });
});
