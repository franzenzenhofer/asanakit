import { describe, expect, it } from 'vitest';
import { poseText } from '../../tests/store-documents.js';
import { familiesOf, libraryFamilies } from './families.js';
import { libraryPoses } from './library.js';
import { listWork } from './listed-work.js';
import { findPicks, listBundled, listOwn } from './pick-list.js';
import { search } from './search.js';

const library = libraryPoses().map(listBundled);
const poseIn = (id: string, family?: string) => ({ pose: { id, family } });

describe('the asanas by family', () => {
  it('are all of the Library, each of them once, in the order of every list', () => {
    expect(libraryFamilies().flatMap(({ asanas }) => asanas)).toEqual(libraryPoses());
    expect(new Set(libraryFamilies().map(({ id }) => id)).size).toBe(libraryFamilies().length);
    expect(libraryFamilies()[0]?.id).toBe('standing');
  });

  it('keep those together that are of one family, wherever they stand, and those without one come last', () => {
    const [twist, lost, seated, other] = [poseIn('a', 'twist'), poseIn('b'), poseIn('c', 'seated'), poseIn('d', 'twist')];
    expect(familiesOf([lost, twist, seated, other])).toEqual([
      { id: 'twist', asanas: [twist, other] }, { id: 'seated', asanas: [seated] }, { id: undefined, asanas: [lost] },
    ]);
  });
});

describe('a family as a word of the search', () => {
  it('finds every asana of it, whatever their names and tags say', () => {
    for (const { id, asanas } of libraryFamilies()) {
      const found = new Set(findPicks(String(id).replaceAll('-', ' '), { own: [], library }).picks.map(({ pose }) => pose.id));
      expect(asanas.filter(({ pose }) => !found.has(pose.id)).map(({ pose }) => pose.id), String(id)).toEqual([]);
    }
  });

  it('finds the own asanas of it too, on every screen', () => {
    const text = poseText('mine-k7q2m', 'Cobra for Ann').replace('figure:', 'family: backbend\nfigure:');
    expect(search('backbend', { own: [listWork({ text })], library }).own).toHaveLength(1);
    expect(findPicks('backbend', { own: [listOwn({ text, hash: 'sha256:0' })], library }).picks[0]).toMatchObject({ origin: 'made-here' });
  });
});
