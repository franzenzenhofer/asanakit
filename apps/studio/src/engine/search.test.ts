import { serializePose } from '@franzenzenhofer/asanakit-engine';
import { describe, expect, it } from 'vitest';
import { poseText, sheetText } from '../../tests/store-documents.js';
import { ownCopy } from '../remix/copy.js';
import { bundledLibrary } from './library.js';
import { listWork, type ListedWork } from './listed-work.js';
import { search } from './search.js';
import { readWork, type Source } from './work.js';

const library = [...bundledLibrary().poses.values()];

const idsFor = (query: string, own: readonly ListedWork<Source>[] = []): readonly string[] => search(query, { own, library }).library.map(({ id }) => id);
const closestTo = (query: string): readonly string[] => search(query, { own: [], library }).closest.map(({ name }) => name);

const WARRIORS = ['virabhadrasana-a', 'virabhadrasana-b', 'virabhadrasana-c', 'viparita-virabhadrasana'];

/** The examples of section 10 of the concept. The first asana must be the one, the others must be there. */
const CONCEPT: readonly (readonly [string, ...string[]])[] = [
  ['Vīrabhadrāsana', ...WARRIORS],
  ['virabhadrasana', ...WARRIORS],
  ['Warrior 2', 'virabhadrasana-b'],
  ['warrior II', 'virabhadrasana-b'],
  ['warrior a', 'virabhadrasana-a'],
  ['warrior b', 'virabhadrasana-b'],
  ['warrior c', 'virabhadrasana-c'],
  ['marichyasana IV', 'marichyasana-d'],
  ['shavasana', 'savasana'],
  ['savasana', 'savasana'],
  ['Śavāsana', 'savasana'],
  ['vrikshasana', 'vrksasana'],
  ['Vṛkṣāsana', 'vrksasana'],
  ['down dog', 'adho-mukha-svanasana'],
];

/**
 * Titles that people have typed for an asana: redirects of the English Wikipedia, read on 2026-12-26 from
 * https://en.wikipedia.org/w/api.php?action=query&prop=redirects (tests/library/search.test.ts has the names of other pages).
 */
const REDIRECTS: readonly (readonly [string, string])[] = [
  ['Vraksasana', 'vrksasana'],
  ['Vrakshasana', 'vrksasana'],
  ['Vrkshasana', 'vrksasana'],
  ['Thrikonasana', 'utthita-trikonasana'],
  ['Utthitha Trikonasana', 'utthita-trikonasana'],
  ['Utthitatrikoṇāsana', 'utthita-trikonasana'],
  ['Parivrta Trikonasana', 'parivrtta-trikonasana'],
  ['Parivṛttatrikoṇāsana', 'parivrtta-trikonasana'],
  ['Chaduranga dandasana', 'chaturanga-dandasana'],
  ['Caturanga Dandasana', 'chaturanga-dandasana'],
  ['Sheershasana', 'sirsasana'],
  ['Shirshasan', 'sirsasana'],
  ['Sirshasana', 'sirsasana'],
  ['Badakonasana', 'baddha-konasana'],
  ['Bhujaungasana', 'bhujangasana'],
  ['Pada Hasthasana', 'padahastasana'],
  ['Padangushtasana', 'padangusthasana'],
  ['Urdva Dhanurasana', 'urdhva-dhanurasana'],
  ['Urdhvamukhasvanasana', 'urdhva-mukha-svanasana'],
  ['Upavistakonasana', 'upavistha-konasana'],
  ['Vasishthasana', 'vasisthasana'],
  ['Chamatkarasana', 'camatkarasana'],
  ['Ardha Candrasana', 'ardha-chandrasana'],
  ['Supta Veerasana', 'supta-virasana'],
  ['Sarvanga asana', 'salamba-sarvangasana'],
  ['Shoulder stand', 'salamba-sarvangasana'],
  ['Pascimottanasana', 'paschimottanasana'],
  ['Samasthitih', 'samasthiti'],
  ['Plough pose', 'halasana'],
  ['Warrior one', 'virabhadrasana-a'],
  ['Warrior two', 'virabhadrasana-b'],
  ['Warrior three', 'virabhadrasana-c'],
];

describe('the library', () => {
  it.each(CONCEPT)('%s', (query, first, ...others) => {
    const ids = idsFor(query);
    expect(ids[0]).toBe(first);
    expect(ids).toEqual(expect.arrayContaining(others));
  });

  it.each(REDIRECTS)('%s', (query, id) => {
    expect(idsFor(query)[0]).toBe(id);
  });
});

/** More slips than the search forgives. The first two were typed by people, see REDIRECTS; the others are made. */
const MISSPELLED: readonly (readonly [string, string])[] = [
  ['Anjeyerasana', 'Añjaneyāsana'],
  ['Prasarita Padottasana', 'Prasārita Pādottānāsana A'],
  ['virbadrasna', 'Vīrabhadrāsana A'],
  ['chatarunga', 'Caturaṅga Daṇḍāsana'],
  ['paschimotasana', 'Paścimottānāsana'],
  ['parsvkonasna', 'Utthita Pārśvakoṇāsana'],
  // The Extended Triangle too, by the short name everybody gives it.
  ['trikonsna', 'Trikoṇāsana'],
  ['savsna', 'Śavāsana'],
  ['hed stand', 'Headstand'],
  ['downwrd dgo', 'Downdog'],
  ['sholder', 'Shoulderstand'],
  ['half mon', 'Half Moon Pose'],
  ['crwo', 'Crow Pose'],
  ['brige', 'Bridge Pose'],
  ['warrior 5', 'Warrior I'],
  ['twisted triangle', 'Revolved Triangle'],
];

describe('the closest names, when nothing is found', () => {
  it.each(MISSPELLED)('%s', (query, name) => {
    const found = search(query, { own: [], library });
    expect(found.library).toEqual([]);
    expect(found.closest.length).toBeLessThanOrEqual(3);
    expect(closestTo(query)).toContain(name);
  });

  it.each(['swimming', 'breakfast', 'computer', 'morning', 'back pain', 'xy'])('has none for %s', (query) => {
    expect(search(query, { own: [], library })).toEqual({ own: [], library: [], closest: [] });
  });

  it('each find their asana', () => {
    for (const [query] of MISSPELLED) {
      for (const { name, pose } of search(query, { own: [], library }).closest) expect(search(name, { own: [], library }).library).toContain(pose);
    }
  });
});

const copyOf = async (id: string, name: string): Promise<ListedWork<Source>> => {
  const original = library.find((pose) => pose.id === id);
  if (original === undefined) throw new Error(id);
  const { document } = await ownCopy(await readWork('pose', { text: serializePose(original) }));
  return listWork({ text: serializePose({ ...document, name }) });
};

describe('the own asanas', () => {
  it('stand first, each group with its best find first', () => {
    const own = [listWork({ text: poseText('a', 'Peaceful Warrior') }), listWork({ text: poseText('b', 'Warrior for Anna') })];
    const found = search('warrior', { own, library });
    expect(found.own.map(({ name }) => name)).toEqual(['Warrior for Anna', 'Peaceful Warrior']);
    expect(found.library[0]?.id).toBe('virabhadrasana-a');
  });

  it('a copy is found by all names of its original, which stays where it was', async () => {
    const own = [await copyOf('vrksasana', 'Balance for Anna')];
    expect(search('vrikshasana', { own, library }).own).toEqual(own);
    expect(search('balance for anna', { own, library })).toEqual({ own, library: [], closest: [] });
    expect(idsFor('vrikshasana', own)).toEqual(idsFor('vrikshasana'));
  });

  it('with a slip do not push away what the library has as it was typed', () => {
    const own = [listWork({ text: poseText('a', 'Malasana') })];
    const found = search('halasana', { own, library });
    expect(found.own).toEqual([]);
    expect(found.library[0]?.id).toBe('halasana');
    expect(found.library.every(({ id }) => id.endsWith('halasana'))).toBe(true);
  });

  it('do not fill the closest names with copies of one asana', async () => {
    const own = [await copyOf('vrksasana', 'Tree for Anna'), await copyOf('vrksasana', 'Tree for Bob')];
    const tree = library.find(({ id }) => id === 'vrksasana');
    expect(search('vrksna', { own, library }).closest.filter(({ name }) => name === 'Vṛkṣāsana')).toEqual([{ name: 'Vṛkṣāsana', pose: tree }]);
    expect(search('tre fr bobb', { own, library }).closest[0]).toEqual({ name: 'Tree for Bob', pose: own[1] });
  });

  it('are left out while nothing is typed: the library is what one browses there', () => {
    const own = [listWork({ text: poseText('a', 'Mine') })];
    expect(search(' - ', { own, library })).toEqual({ own: [], library, closest: [] });
  });
});

it('finds sheets by their names', () => {
  const sheets = [...bundledLibrary().sheets.values()].map(({ id, name }) => ({ id, name, aliases: [], tags: [] }));
  const own = [listWork({ text: sheetText('monday', 'Surya Namaskara on Monday', ['tree', 'warrior']) })];
  const found = search('suria namaskar', { own, library: sheets });
  expect(found.own).toEqual(own);
  expect(found.library.map(({ id }) => id).toSorted()).toEqual(['surya-namaskara-a', 'surya-namaskara-b']);
});
