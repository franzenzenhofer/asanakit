import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import { RECOMMENDED_FAMILIES, RECOMMENDED_TAGS, searchPoses } from '@franzenzenhofer/asanakit-engine';

/** The words about the bundled poses: `docs/library/README.md` has the rules, `docs/library/references.md` the source of each name. */
const library = bundledLibrary();
const poses = [...library.poses.values()];

describe('the names', () => {
  test('are never shared: no name, Sanskrit name or alias belongs to two poses', () => {
    const owners = new Map<string, string[]>();
    for (const { id, name, sanskrit = name, aliases } of poses) {
      for (const text of new Set([name, sanskrit, ...aliases].map((one) => one.toLowerCase()))) {
        owners.set(text, [...(owners.get(text) ?? []), id]);
      }
    }
    expect([...owners].filter(([, ids]) => ids.length > 1)).toEqual([]);
  });

  // The search leaves the word out, so such an alias would add nothing.
  test('of an alias are more than a name with the word Pose', () => {
    expect(poses.flatMap(({ id, name, aliases }) => aliases.filter((alias) => alias === `${name} Pose`).map((alias) => `${id}: ${alias}`))).toEqual([]);
  });

  test('of a translation say what the Sanskrit means: no English pose name, no letter of a form', () => {
    expect(poses.flatMap(({ id, translation = '' }) => (/ Pose$| [A-D]$/.test(translation) ? [`${id}: ${translation}`] : []))).toEqual([]);
  });

  // What teachers type, each word with the pose it must find first; references.md says where it is written.
  test.each([
    ['downdog', 'adho-mukha-svanasana'], ['updog', 'urdhva-mukha-svanasana'], ['pyramid', 'parsvottanasana'],
    ['reverse plank', 'purvottanasana'], ['plow', 'halasana'], ['crane', 'bakasana'], ['side crane', 'parsva-bakasana'],
    ['cobblers', 'baddha-konasana'], ['butterfly', 'baddha-konasana'], ['awkward', 'utkatasana'], ['powerful', 'utkatasana'],
    ['low plank', 'chaturanga-dandasana'], ['high plank', 'phalakasana'], ['dolphin plank', 'forearm-plank'],
    ['crescent moon', 'anjaneyasana'], ['low squat', 'malasana'], ['seated forward bend', 'paschimottanasana'],
    ['standing forward bend', 'uttanasana'], ['wide-legged forward bend', 'prasarita-padottanasana-a'],
    ['reclining hand to big toe', 'supta-padangusthasana'], ['Mritasana', 'savasana'], ['Naukasana', 'navasana'],
    ['Paripurna Navasana', 'navasana'], ['Bidalasana', 'marjaryasana'], ['Chakrasana', 'urdhva-dhanurasana'],
    ['Kumbhakasana', 'phalakasana'], ['Salamba Sirsasana', 'sirsasana'], ['Hastapadasana', 'uttanasana'],
    ['Shishu Asana', 'balasana'], ['Tryanga Mukhaikapada Paschimottanasana', 'triang-mukha-eka-pada-paschimottanasana'],
    ['Eka Pada Koundinyasana II', 'eka-pada-koundinyasana'], ['Bridge Pose', 'setu-bandha-sarvangasana'],
    ['Splits', 'hanumanasana'], ['cat cow', 'bitilasana'], ['thread the needle', 'parsva-balasana'],
    ['eye of the needle', 'sucirandhrasana'], ['figure four', 'sucirandhrasana'], ['dead pigeon', 'sucirandhrasana'],
    ['Suchirandhrasana', 'sucirandhrasana'], ['belly twist', 'jathara-parivartanasana'], ['perfect pose', 'siddhasana'],
    ['adepts pose', 'siddhasana'], ['half locust', 'ardha-salabhasana'], ['Ardha Shalabhasana', 'ardha-salabhasana'],
    ['half splits', 'ardha-hanumanasana'], ['upward extended foot', 'urdhva-prasarita-padasana'],
    ['side-reclining leg lift', 'anantasana'], ['vishnus couch', 'anantasana'], ['bird of paradise', 'svarga-dvijasana'],
    ['pendant', 'lolasana'], ['heron', 'krounchasana'], ['Kraunchasana', 'krounchasana'],
    ['Eka Pada Koundinyasana I', 'eka-pada-koundinyasana-i'], ["Sage Koundinya's Pose I", 'eka-pada-koundinyasana-i'],
    ["Sage Koundinya's Pose II", 'eka-pada-koundinyasana'], ['flying splits', 'eka-pada-koundinyasana'],
    ['inverted staff', 'dwi-pada-viparita-dandasana'], ['Dvi Pada Viparita Dandasana', 'dwi-pada-viparita-dandasana'],
    ['reclined cow face', 'supta-gomukhasana'], ['reclined shoelace', 'supta-gomukhasana'], ['cow face', 'gomukhasana'],
    ['Sage Koundinya I', 'eka-pada-koundinyasana-i'], ['Sage Koundinya II', 'eka-pada-koundinyasana'],
    ['humble warrior', 'baddha-virabhadrasana'], ['bound warrior', 'baddha-virabhadrasana'], ['warrior', 'virabhadrasana-a'],
    ['downward-facing hero', 'adho-mukha-virasana'], ['hero', 'virasana'], ['seated side bend', 'parsva-sukhasana'],
    ['Baddha Parsvakonasana', 'baddha-utthita-parsvakonasana'],
    ['bound side angle', 'baddha-utthita-parsvakonasana'], ['bound extended side angle', 'baddha-utthita-parsvakonasana'],
    ['tripod headstand', 'salamba-sirsasana-ii'], ['Sirsasana II', 'salamba-sirsasana-ii'], ['headstand', 'sirsasana'],
    ['half locust B', 'ardha-salabhasana-b'], ['Ardha Shalabhasana B', 'ardha-salabhasana-b'],
    ['arm pressure', 'bhujapidasana'],
    ['reclining turtle', 'supta-kurmasana'], ['embryo in the womb', 'garbha-pindasana'], ['Garbhasana', 'garbha-pindasana'],
    ['rooster', 'kukkutasana'], ['cockerel', 'kukkutasana'],
    ['reclining angle', 'supta-konasana'], ['both big toes', 'ubhaya-padangusthasana'], ['reclining big toe', 'supta-padangusthasana'],
    ['upward-facing seated forward fold', 'urdhva-mukha-paschimottanasana'], ['extended legs', 'uttana-padasana'],
    ['upward lotus', 'urdhva-padmasana'], ['embryo', 'pindasana'], ['bound lotus', 'baddha-padmasana'], ['yoga seal', 'yoga-mudra'],
    ['scale', 'utpluthih'], ['Tolasana', 'utpluthih'], ['half headstand', 'ardha-sirsasana'], ['lotus', 'padmasana'],
  ])('%s finds %s', (query, id) => {
    expect(searchPoses(query, poses)[0]?.id).toBe(id);
  });
});

/** The letters of Light on Yoga without marks, and a hyphen for each space: "The id" in `docs/library/README.md`. */
const spelled = (sanskrit: string): string => sanskrit.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
  .replace(/c(?=[a-gi-z])/g, 'ch').replace(/au/g, 'ou').replace(/\bdvi\b/g, 'dwi').replace(/[^a-z]+/g, '-');

/** Ids that other ids of the list continue with the letter or the number of a form. */
const bareBesideForms = (ids: readonly string[]): string[] =>
  ids.filter((id) => ids.some((other) => other.startsWith(`${id}-`) && /^([a-d]|i{1,3}|iv)$/.test(other.slice(id.length + 1))));

interface Named { readonly id: string; readonly sanskrit?: string | undefined }
const misspelled = (named: readonly Named[]): string[] =>
  named.flatMap(({ id, sanskrit }) => (sanskrit === undefined || spelled(sanskrit) === id ? [] : [id]));

/** Here the book does not follow its own Sanskrit, and the id follows the book. */
const SPELLED_BY_THE_BOOK = ['ruchikasana', 'samasthiti', 'tiriang-mukhottanasana'];

/** Ids from before the rule. Both lists only get shorter: a new asana never goes in. */
const MISSPELLED_BEFORE = [
  'ashtanga-namaskara', 'ashva-sanchalanasana', 'camatkarasana', 'eka-pada-koundinyasana', 'forearm-plank', 'high-lunge', 'simhasana',
  'sucirandhrasana', 'supta-padangusthasana-b', 'triang-mukha-eka-pada-paschimottanasana', 'trikonasana-arm-over-ear',
  'uttana-shishosana', 'utthan-pristhasana',
];
const BARE_BEFORE = [
  'ardha-matsyendrasana', 'ardha-salabhasana', 'baddha-konasana', 'bharadvajasana', 'bhujangasana', 'dwi-pada-sirsasana',
  'eka-pada-koundinyasana', 'eka-pada-rajakapotasana', 'eka-pada-sirsasana', 'gomukhasana', 'kapotasana', 'malasana', 'parighasana',
  'paschimottanasana', 'salabhasana', 'salamba-sarvangasana', 'simhasana', 'supta-padangusthasana', 'tittibhasana',
  'upavistha-konasana', 'urdhva-mukha-paschimottanasana', 'utthita-hasta-padangusthasana',
];

describe('the ids', () => {
  const toMake = JSON.parse(readFileSync(new URL('../../docs/library/to-make.json', import.meta.url), 'utf8')) as readonly Named[];
  const named: readonly Named[] = [...poses, ...toMake];

  test('are the Sanskrit line in the letters of Light on Yoga, in the library and on the list of asanas to make', () => {
    expect(misspelled(named).sort()).toEqual([...MISSPELLED_BEFORE, ...SPELLED_BY_THE_BOOK].sort());
  });

  test('never stand bare beside a lettered or numbered form', () => {
    expect(bareBesideForms(named.map(({ id }) => id)).sort()).toEqual(BARE_BEFORE);
  });

  test.each([
    ['shayanasana', 'Śayanāsana'], ['kashyapasana', 'Kaśyapāsana'], ['cakrasana', 'Cakrāsana'], ['dvi-hasta-bhujasana', 'Dvi Hasta Bhujāsana'],
    ['vrishchikasana-i', 'Vṛścikāsana I'], ['vasisthasana-b', 'Vasiṣṭhāsana, leg raised'], ['malasana', 'Mālāsana I'],
  ])('%s is no id for %s', (id, sanskrit) => {
    expect(misspelled([{ id, sanskrit }])).toEqual([id]);
  });

  test('beside a form are found, and a name that only begins the same is not', () => {
    expect(bareBesideForms(['gherandasana', 'gherandasana-ii'])).toEqual(['gherandasana']);
    expect(bareBesideForms(['vasisthasana', 'vasisthasana-leg-raised', 'padmasana', 'padmasana-in-sirsasana', 'viranchyasana-i', 'viranchyasana-ii'])).toEqual([]);
  });
});

describe('the tags', () => {
  test('are words of the documented list, each once', () => {
    expect(poses.flatMap(({ id, tags }) =>
      tags.filter((tag, i) => !Object.hasOwn(RECOMMENDED_TAGS, tag) || tags.indexOf(tag) !== i).map((tag) => `${id}: ${tag}`))).toEqual([]);
  });

  test('say nothing that a family or a sheet says', () => {
    const said: readonly string[] = [...RECOMMENDED_FAMILIES, ...library.sheets.keys()];
    expect(Object.keys(RECOMMENDED_TAGS).filter((tag) => said.includes(tag))).toEqual([]);
  });

  // Before, a tag repeated the family; now the search reads the family itself.
  test('need not repeat the family for the search', () => {
    for (const word of ['twist', 'forward fold', 'backbend', 'seated']) {
      const found = searchPoses(word, poses).map(({ id }) => id);
      const family = word.replace(' ', '-');
      expect(poses.filter((pose) => pose.family === family && !found.includes(pose.id)), word).toEqual([]);
    }
  });

  test('are all in use', () => {
    const used = new Set(poses.flatMap(({ tags }) => tags));
    expect(Object.keys(RECOMMENDED_TAGS).filter((tag) => !used.has(tag))).toEqual([]);
  });
});
