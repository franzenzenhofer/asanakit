import { describe, expect, it } from 'vitest';
import { libraryPose, libraryPoses } from './library.js';
import { BUNDLED, variationsOf, type Related } from './variations.js';

const view = libraryPose('tadasana');
if (view === undefined) throw new Error('no Mountain Pose');

const asana = (id: string, baseId?: string): Related => ({ id, baseId, view, origin: 'library' });

const mine = (id: string, baseId: string): Related => ({ id, baseId, view, origin: 'made-here' });

const SHELF = [asana('tree'), asana('tree-low', 'tree'), asana('boat'), asana('tree-wide', 'tree')];

const idsOf = (id: string, own: readonly Related[] = []): string[] => variationsOf(id, own, SHELF).map((other) => other.id);

describe('the variations of an asana', () => {
  it('are those that are made from it, those of the teacher last', () => {
    expect(idsOf('tree', [mine('mine', 'tree'), mine('other', 'boat')])).toEqual(['tree-low', 'tree-wide', 'mine']);
  });

  it('of a variation are its base and the others that have the same one', () => {
    expect(idsOf('tree-low')).toEqual(['tree', 'tree-wide']);
    expect(idsOf('mine', [mine('mine', 'tree')])).toEqual(['tree', 'tree-low', 'tree-wide']);
  });

  it('are none for an asana that stands alone, and for one that nobody has', () => {
    expect(idsOf('boat')).toEqual([]);
    expect(idsOf('monday')).toEqual([]);
  });

  it('has an own asana once, also when the library knows its id', () => {
    const found = variationsOf('tree', [mine('tree-low', 'tree')], SHELF);
    expect(found.map(({ id, origin }) => [id, origin])).toEqual([['tree-wide', 'library'], ['tree-low', 'made-here']]);
  });

  it('of the Library stand beside their base, and it beside them', () => {
    const bundled = (id: string): string[] => variationsOf(id, []).map((other) => other.id);
    expect(bundled('virabhadrasana-b')).toEqual(['viparita-virabhadrasana']);
    expect(bundled('viparita-virabhadrasana')).toEqual(['virabhadrasana-b']);
  });

  it('are looked for among all bundled asanas', () => {
    expect(BUNDLED.map(({ id }) => id).sort()).toEqual(libraryPoses().map(({ pose: { id } }) => id).sort());
    expect(variationsOf('tadasana', [mine('mine', 'tadasana')]).map(({ id }) => id)).toContain('mine');
  });
});
