import { describe, expect, it } from 'vitest';
import { LIBRARY_FAMILIES, libraryPoses } from '../../engine/library.js';
import { NO_FILTERS, YOURS } from './filters.js';
import { byFamily, findAsanas, type Found } from './find.js';

const names = ({ asanas }: Pick<Found, 'asanas'>): readonly string[] => asanas.map(({ view }) => view.pose.name);

describe('without a search', () => {
  it('every asana of the Library is there once, each below its family', () => {
    const { asanas, isBeyond } = findAsanas('', [], NO_FILTERS);
    const shelves = byFamily(asanas);
    expect(asanas).toHaveLength(libraryPoses().length);
    expect(shelves.map(({ family }) => family)).toEqual(LIBRARY_FAMILIES);
    expect(shelves.flatMap((shelf) => shelf.asanas)).toHaveLength(asanas.length);
    expect(isBeyond).toBe(false);
  });

  it('a family and a level count together', () => {
    const { asanas } = findAsanas('', [], { shelf: 'twist', level: '3' });
    expect(asanas.length).toBeGreaterThan(0);
    expect(asanas.every(({ view: { pose } }) => pose.family === 'twist' && pose.difficulty === 3)).toBe(true);
  });

  it('nothing of the Library is among the own ones', () => {
    expect(findAsanas('', [], { shelf: YOURS, level: 'all' }).asanas).toEqual([]);
  });
});

describe('a search', () => {
  it('finds a name as it is usually spelled', () => {
    expect(names(findAsanas('shavasana', [], NO_FILTERS))).toEqual(['Corpse Pose']);
  });

  it('offers what is near when nothing has the name, and each asana once', () => {
    const { asanas, near } = findAsanas('wariorr zz', [], NO_FILTERS);
    expect(asanas).toEqual([]);
    expect(near.length).toBeGreaterThan(0);
    expect(new Set(near.map(({ id }) => id)).size).toBe(near.length);
  });

  it('shows the finds of all asanas where the filters hide every one, and only those of the filters otherwise', () => {
    const beyond = findAsanas('shavasana', [], { shelf: 'seated', level: 'all' });
    expect([names(beyond), beyond.isBeyond]).toEqual([['Corpse Pose'], true]);
    const within = findAsanas('warrior', [], { shelf: 'standing', level: 'all' });
    expect([within.asanas.every(({ view }) => view.pose.family === 'standing'), within.isBeyond]).toEqual([true, false]);
  });
});
