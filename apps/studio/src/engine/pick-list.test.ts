import { contentHash, parsePose } from '@franzenzenhofer/asanakit-engine';
import { describe, expect, it } from 'vitest';
import { poseText, variationText } from '../../tests/store-documents.js';
import { libraryPoses } from './library.js';
import { findPicks, listBundled, listOwn } from './pick-list.js';

const TREE = poseText('vrksasana-k7q2m', 'Soft Tree');
const hash = await contentHash(parsePose(TREE));
const own = [
  listOwn({ text: TREE, hash, origin: 'received' }),
  listOwn({ text: variationText('low-x2x2x', 'Low tree', { base: 'vrksasana-k7q2m', hash }), base: TREE, hash }),
];
const library = libraryPoses().map(listBundled);

const names = (query: string): string[] => findPicks(query, { own, library }).picks.map(({ pose: { name } }) => name);

describe('the asanas to pick from', () => {
  it('are the whole Library as long as nothing is typed', () => {
    expect(names('')).toHaveLength(library.length);
    expect(names(' ')).toHaveLength(library.length);
  });

  it('begin like the index of the Library', () => {
    const { picks } = findPicks('', { own, library });
    expect(picks.map(({ pose: { id } }) => id)).toEqual(libraryPoses().map(({ pose: { id } }) => id));
    expect(picks[0]?.pose).toMatchObject({ family: 'standing', difficulty: 1 });
  });

  it('are the own ones first when a search finds them, variations too', () => {
    const { picks, closest } = findPicks('tree', { own, library });
    expect(picks.slice(0, 3).map(({ pose: { name }, origin }) => [name, origin])).toEqual([['Soft Tree', 'received'], ['Low tree', 'made-here'], ['Tree Pose', 'library']]);
    expect(closest).toEqual([]);
  });

  it('are not found by the random letters of an id', () => {
    expect(names('k7q2m')).toEqual([]);
  });

  it('are none when nothing is found, and the closest names are offered', () => {
    const { picks, closest } = findPicks('vrksna', { own, library });
    expect(picks).toEqual([]);
    expect(closest.map(({ name }) => name)).toContain('Vṛkṣāsana');
  });
});
