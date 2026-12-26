import { describe, expect, it } from 'vitest';
import { RECOMMENDED_FAMILIES } from '@franzenzenhofer/asanakit-engine';
import { openedPose } from '../library/opened-pose.js';
import { emptyFilter, families, familyChoices, findPoses, library, thumbnail, type LibraryFilter } from './library.js';
import { storedPose } from '../../tests/stored.js';

const found = (filter: Partial<LibraryFilter>) =>
  findPoses({ ...emptyFilter, ...filter }, []).bundled.map(({ pose }) => pose);

describe('family choices for a pose being edited', () => {
  it('are the recommended families', () => {
    expect(familyChoices(undefined)).toEqual(RECOMMENDED_FAMILIES);
    expect(familyChoices('supine')).toEqual(RECOMMENDED_FAMILIES);
  });

  it('keep a family of a teacher, so the pose does not lose it', () => {
    expect(familyChoices('my-own-family')).toEqual([...RECOMMENDED_FAMILIES, 'my-own-family']);
  });
});

describe('library filter', () => {
  it('offers every family the poses have, once and in order', () => {
    const offered = families();
    expect(offered).toEqual([...new Set(offered)].sort());
    expect(offered).toContain('standing');
    // The families together cover the library: no pose is out of reach of the chips.
    const reached = offered.flatMap((family) => found({ family }));
    expect(reached).toHaveLength(library().entries.length);
  });

  it('shows every pose while nothing is chosen', () => {
    expect(found({})).toHaveLength(library().entries.length);
  });

  it('narrows by family, level and search together', () => {
    const seated = found({ family: 'seated' });
    expect(seated.length).toBeGreaterThan(0);
    expect(seated.every((pose) => pose.family === 'seated')).toBe(true);

    const easySeated = found({ family: 'seated', difficulty: 1 });
    expect(easySeated.length).toBeGreaterThan(0);
    expect(easySeated.length).toBeLessThan(seated.length);
    expect(easySeated.every((pose) => pose.difficulty === 1)).toBe(true);

    expect(found({ family: 'seated', query: 'SUKHASANA' }).map((pose) => pose.id)).toEqual(['sukhasana', 'parsva-sukhasana']);
    expect(found({ family: 'standing', query: 'sukhasana' })).toEqual([]);
  });
});

describe('the search', () => {
  const idsFor = (query: string): readonly string[] => found({ query }).map(({ id }) => id);

  it('finds a Sanskrit name with and without its accents', () => {
    expect(idsFor('paścimottānāsana')).toContain('paschimottanasana');
    expect(idsFor('paschimottanasana')).toEqual(idsFor('paścimottānāsana'));
    // The same name with each accent typed as a character of its own.
    expect(idsFor('Paścimottānāsana'.normalize('NFD'))).toEqual(idsFor('paścimottānāsana'));
    expect(idsFor('viparita karani')).toEqual(['viparita-karani']);
  });

  it.each([
    ['name', 'chair pose', 'utkatasana'],
    ['translation', 'fierce pose', 'utkatasana'],
    ['alias', 'front splits', 'hanumanasana'],
  ])('finds a pose by its %s', (_field, query, id) => {
    expect(idsFor(query)).toContain(id);
  });

  it('puts the best find first', () => {
    expect(idsFor('warrior 2')[0]).toBe('virabhadrasana-b');
    expect(idsFor('trikonasana')).toEqual(['utthita-trikonasana', 'parivrtta-trikonasana']);
  });
});

describe('the search among own poses', () => {
  const saved = [storedPose('my-warrior', 'Vīrabhadrāsana mit Gurt'), storedPose('my-fish', 'Halasona')];
  const ownNames = (filter: Partial<LibraryFilter>) =>
    findPoses({ ...emptyFilter, ...filter }, saved).own.map((own) => own.saved.name);

  it('shows all of them while nothing is typed, in the order they were saved', () => {
    expect(ownNames({})).toEqual(['Vīrabhadrāsana mit Gurt', 'Halasona']);
  });

  it('knows the same spellings as in the library', () => {
    expect(ownNames({ query: 'veerabhadrasana' })).toEqual(['Vīrabhadrāsana mit Gurt']);
  });

  it('forgives no slip when the library has what was typed', () => {
    expect(ownNames({ query: 'halasana' })).toEqual([]);
    expect(ownNames({ query: 'halasone' })).toEqual(['Halasona']);
  });

  it('obeys the chips too', () => {
    expect(ownNames({ family: 'standing' })).toEqual([]);
  });
});

describe('the small picture of a pose', () => {
  it('is drawn once per pose', () => {
    const [first, second] = library().entries;
    if (first === undefined || second === undefined) throw new Error('the library is empty');
    expect(thumbnail(first.pose)).toMatch(/^<svg/);
    expect(thumbnail(first.pose)).not.toBe(thumbnail(second.pose));
    expect(thumbnail(first.pose)).toBe(thumbnail(first.pose));
  });
});

describe('the pose a pose page shows', () => {
  const mine = storedPose('tadasana', 'My mountain');

  it('is the library pose or the own one with the same id, as the address says', () => {
    expect(openedPose({ page: 'pose', id: 'tadasana' }, [mine])?.saved).toBeUndefined();
    expect(openedPose({ page: 'my-pose', id: 'tadasana' }, [mine])).toMatchObject({ spec: { name: 'My mountain' }, saved: mine });
  });

  it('is nothing for an id nobody has, or an own pose that cannot be read', () => {
    expect(openedPose({ page: 'my-pose', id: 'balasana' }, [mine])).toBeNull();
    expect(openedPose({ page: 'my-pose', id: 'tadasana' }, [{ ...mine, yaml: 'asanakit: 1' }])).toBeNull();
  });
});
