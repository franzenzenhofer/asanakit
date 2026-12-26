import { describe, expect, it } from 'vitest';
import { closestNames } from './closest.js';
import type { SearchablePose } from './fields.js';

const pose = (name: string, more: Partial<SearchablePose> = {}): SearchablePose =>
  ({ id: name.toLowerCase().replaceAll(' ', '-'), name, aliases: [], tags: [], ...more });

const namesFor = (query: string, poses: readonly SearchablePose[]): readonly string[] =>
  closestNames(query, poses).map(({ name }) => name);

const crow = pose('Crow Pose', { sanskrit: 'Bakāsana' });
const warrior = pose('Warrior I', { sanskrit: 'Vīrabhadrāsana A' });
const dog = pose('Downward-Facing Dog', { aliases: ['Down Dog'], translation: 'Hound', tags: ['stretch'] });

describe('how close is close', () => {
  it.each([
    ['one of four letters', 'crwo', ['Crow Pose']],
    ['two of ten letters', 'virbadrasna', ['Vīrabhadrāsana A']],
    ['the beginning of a name', 'virbadr', ['Vīrabhadrāsana A']],
    ['a later word of a name', 'facnig dgo', ['Downward-Facing Dog']],
    ['more than one letter in three', 'crxyz', []],
    ['a word of two letters', 'cx', []],
    ['nothing typed', ' ', []],
  ])('%s wrong: %s', (_case, query, names) => {
    expect(namesFor(query, [warrior, crow, dog])).toEqual(names);
  });

  it('counts the names a person reads, and neither the id nor a translation or a tag', () => {
    expect(namesFor('hxund', [dog])).toEqual([]);
    expect(namesFor('strxtch', [dog])).toEqual([]);
    expect(namesFor('zebar', [pose('Crow', { id: 'zebra' })])).toEqual([]);
  });
});

describe('the order', () => {
  it('goes by the wrong letters, then by what is left of the name', () => {
    expect(namesFor('hed stand', [pose('Handstand'), pose('Headstand Twist'), pose('Headstand')])).toEqual(['Headstand', 'Headstand Twist', 'Handstand']);
  });

  it('leaves equal names in the order they came in', () => {
    expect(namesFor('warrier 5', [pose('Warrior II'), warrior])).toEqual(['Warrior II', 'Warrior I']);
  });
});

describe('every name leads somewhere else', () => {
  it('a pose stands there once, under its closest name, as it is written', () => {
    expect(closestNames('doun dgo', [dog])).toEqual([{ name: 'Down Dog', pose: dog }]);
  });

  it('a name that two poses have stands there once, for the first', () => {
    const copy = pose('Balance for Anna', { sanskrit: 'Bakasana' });
    expect(closestNames('bkasna', [crow, copy])).toEqual([{ name: 'Bakāsana', pose: crow }]);
  });
});
