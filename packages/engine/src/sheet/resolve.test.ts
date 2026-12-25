import { describe, expect, it } from 'vitest';
import { parsePose, type PoseSpec } from '../format/index.js';
import { describeMissing, missingPoses, poseFinder, type PoseShelf } from './index.js';

const poseOf = (id: string, name: string): PoseSpec => parsePose(`{ asanakit: 3, kind: pose, id: ${id}, name: ${name} }`);

const own = new Map([['tree', poseOf('tree', 'My tree')], ['mine', poseOf('mine', 'Mine')]]);
const library = new Map([['tree', poseOf('tree', 'Tree')], ['mountain', poseOf('mountain', 'Mountain')]]);

describe('poseFinder', () => {
  it('looks in the document, then in the own poses, then in the library', () => {
    const find = poseFinder([poseOf('tree', 'Their tree')], { own, library });
    expect(find('tree')).toMatchObject({ from: 'inline', pose: { name: 'Their tree' } });
    expect(poseFinder([], { own, library })('tree')).toMatchObject({ from: 'own', pose: { name: 'My tree' } });
    expect(poseFinder(undefined, { library })('tree')).toMatchObject({ from: 'library', pose: { name: 'Tree' } });
    expect(find('nowhere')).toBeUndefined();
  });

  it('takes the last of two inline poses with one id', () => {
    expect(poseFinder([poseOf('x', 'First'), poseOf('x', 'Second')], {})('x')?.pose.name).toBe('Second');
  });

  it('gives the same object for the same id, with defaults filled in', () => {
    const find = poseFinder([{ asanakit: 3, kind: 'pose', id: 'x', name: 'X' }], {});
    expect(find('x')?.pose.figure.grounded).toBe(true);
    expect(find('x')?.pose).toBe(find('x')?.pose);
  });

  it('does not go on to the library when an own pose cannot be read', () => {
    const broken: PoseShelf = { has: () => true, get: (id) => parsePose('asanakit: 1', id) };
    const find = poseFinder([poseOf('x', 'Theirs')], { own: broken, library });
    expect(find('x')?.pose.name).toBe('Theirs');
    expect(() => find('tree')).toThrow(/^tree: /);
  });
});

describe('missingPoses', () => {
  it('names the section, the step and the id of every step without a pose', () => {
    const sections = [
      { name: 'Warm up', steps: [{ pose: 'tree' }, { pose: 'gone' }] },
      { name: 'Rest', steps: [{ pose: 'gone' }] },
    ];
    expect(missingPoses(sections, poseFinder([], { library })).map(describeMissing)).toEqual([
      'Warm up, step 2: unknown pose "gone"',
      'Rest, step 1: unknown pose "gone"',
    ]);
  });
});
