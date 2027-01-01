import { describe, expect, test } from 'vitest';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import { muscleAndSide, namedSides, RECOMMENDED_FAMILIES, RECOMMENDED_TAGS, searchPoses, type MuscleId } from '@franzenzenhofer/asanakit-engine';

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

/**
 * A muscle that is in both lists for the same side, or without a side, says only that the two halves of the body do different
 * things with it. With a side in each list it says which half does what, and needs no reason here.
 */
const TURNED = 'one side of the waist turns or bends the trunk, the other gets longer';
const TWO_LEGS = 'the two legs differ';
const BOTH: Readonly<Record<string, Partial<Record<MuscleId, string>>>> = {
  'ardha-matsyendrasana': { obliques: TURNED },
  'bharadvajasana': { obliques: TURNED },
  'jathara-parivartanasana': { obliques: TURNED },
  'marichyasana-c': { obliques: TURNED },
  'marichyasana-d': { obliques: TURNED },
  'parighasana': { obliques: TURNED },
  'parsva-sukhasana': { obliques: TURNED },
  'parivrtta-janu-sirsasana': { obliques: TURNED },
  'parivrtta-parsvakonasana': { obliques: TURNED },
  'parivrtta-trikonasana': { obliques: TURNED },
  'parivrtta-utkatasana': { obliques: TURNED },
  'utthita-parsvakonasana': { obliques: TURNED },
  'utthita-trikonasana': { obliques: TURNED },
  'viparita-virabhadrasana': { obliques: TURNED },
  'anjaneyasana': { quadriceps: `${TWO_LEGS}: the front one carries, the hip of the back one is open` },
  'garudasana': { gluteus: `${TWO_LEGS}: the bent standing one carries, the other crosses over it` },
  'natarajasana': { quadriceps: `${TWO_LEGS}: the standing one is held straight, the knee of the lifted one is drawn back` },
  'triang-mukha-eka-pada-paschimottanasana': { quadriceps: `${TWO_LEGS}: one is held straight, one is folded back` },
  'urdhva-prasarita-eka-padasana': {
    gluteus: `${TWO_LEGS}: one is lifted, the trunk folds over the other`,
    hamstrings: `${TWO_LEGS}: one is lifted, the trunk folds over the other`,
  },
  'virabhadrasana-c': { hamstrings: `${TWO_LEGS}: one is lifted, the trunk tips over the other` },
};

test('a muscle is engaged and stretched on one side only where the two sides of the body differ, for a reason written here', () => {
  const both = poses.flatMap(({ id, muscles: { engaged, stretched } }) =>
    engaged.map(muscleAndSide).filter(({ muscle }) => namedSides(engaged, muscle).some((side) => namedSides(stretched, muscle).includes(side)))
      .map(({ muscle }) => `${id}: ${muscle}`));
  expect(both.sort()).toEqual(Object.entries(BOTH).flatMap(([id, muscles]) => Object.keys(muscles).map((muscle) => `${id}: ${muscle}`)).sort());
});
