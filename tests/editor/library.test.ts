import { describe, expect, it } from 'vitest';
import { emptyFilter, families, familyChoices, library, matches, type LibraryFilter } from '../../editor/app/state/library.js';

const found = (filter: Partial<LibraryFilter>) =>
  library().entries.map((e) => e.pose).filter((pose) => matches(pose, { ...emptyFilter, ...filter }));

describe('family choices for a pose being edited', () => {
  it('are the families of the library', () => {
    expect(familyChoices(undefined)).toEqual(families());
    expect(familyChoices('supine')).toEqual(families());
  });

  it('keep a family the library does not have, so the pose does not lose it', () => {
    expect(familyChoices('my-own-family')).toEqual([...families(), 'my-own-family']);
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

    expect(found({ family: 'seated', query: 'SUKHASANA' }).map((pose) => pose.id)).toEqual(['sukhasana']);
    expect(found({ family: 'standing', query: 'sukhasana' })).toEqual([]);
  });
});
