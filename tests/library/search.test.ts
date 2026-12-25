import { describe, expect, it } from 'vitest';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import { searchPoses, type PoseSpec } from '@franzenzenhofer/asanakit-engine';

const poses = [...bundledLibrary().poses.values()];
const idsFor = (query: string): readonly string[] => searchPoses(query, poses).map(({ id }) => id);

/**
 * Spellings from pages that teachers read and write, each with the pose it must find first. Read on 2026-12-25:
 * - Wikipedia: https://en.wikipedia.org/wiki/List_of_asanas
 * - Art of Living: https://www.artofliving.org/au-en/yoga-poses-categories
 * - Yogateket: https://www.yogateket.com/blog/yoga-poses-names-sanskrit-pranayama
 * - Yoga Journal: https://www.yogajournal.com/pose-finder/pose-finder/?scope=anon
 */
const SEEN: readonly (readonly [string, string, string])[] = [
  ['Wikipedia', 'Adho Mukha Shvanasana', 'adho-mukha-svanasana'],
  ['Wikipedia', 'Adho Mukha Vrikshasana', 'adho-mukha-vrksasana'],
  ['Wikipedia', 'Ardha Chandrasana', 'ardha-chandrasana'],
  ['Wikipedia', 'Janusirsasana', 'janu-sirsasana-a'],
  ['Wikipedia', 'Kaundinyasana', 'eka-pada-koundinyasana'],
  ['Wikipedia', 'Marjariasana', 'marjaryasana'],
  ['Wikipedia', 'Parshvakonasana', 'utthita-parsvakonasana'],
  ['Wikipedia', 'Parshvottanasana', 'parsvottanasana'],
  ['Wikipedia', 'Shalabhasana', 'salabhasana'],
  ['Wikipedia', 'Shavasana', 'savasana'],
  ['Wikipedia', 'Shirshasana', 'sirsasana'],
  ['Wikipedia', 'Upavishta Konasana', 'upavistha-konasana'],
  ['Wikipedia', 'Urdhva Mukha Shvanasana', 'urdhva-mukha-svanasana'],
  ['Wikipedia', 'Ushtrasana', 'ustrasana'],
  ['Wikipedia', 'Utthita Hastapadangusthasana', 'utthita-hasta-padangusthasana'],
  ['Wikipedia', 'Vasishtasana', 'vasisthasana'],
  ['Wikipedia', 'Virabhadrasana II', 'virabhadrasana-b'],
  ['Wikipedia', 'Vrikshasana', 'vrksasana'],
  ['Art of Living', 'Veerabhadrasana', 'virabhadrasana-a'],
  ['Art of Living', 'Parsarita Padotanasana', 'prasarita-padottanasana-a'],
  ['Art of Living', 'Janu Shirasasana', 'janu-sirsasana-a'],
  ['Art of Living', 'Poorvottanasana', 'purvottanasana'],
  ['Art of Living', 'Badhakonasana', 'baddha-konasana'],
  ['Art of Living', 'Shalabasana', 'salabhasana'],
  ['Art of Living', 'Setubandhasana', 'setu-bandhasana'],
  ['Art of Living', 'Shoulder Stand', 'salamba-sarvangasana'],
  ['Art of Living', 'Child Pose', 'balasana'],
  ['Yogateket', 'Pada Hastasana', 'padahastasana'],
  ['Yogateket', 'Camatkarasana', 'camatkarasana'],
  ['Yogateket', 'Vrksasana', 'vrksasana'],
  ['Yogateket', 'Savasana', 'savasana'],
  ['Yogateket', 'Eagle Pose', 'garudasana'],
  ['Yoga Journal', 'Marichyasana III', 'marichyasana-c'],
  ['Yoga Journal', 'Utthita Hasta Padangustasana', 'utthita-hasta-padangusthasana'],
  ['Yoga Journal', 'Warrior III Pose', 'virabhadrasana-c'],
  ['Yoga Journal', 'Legs-Up-the-Wall Pose', 'viparita-karani'],
];

/** Made with the usual ways to spell a sound and to type in a hurry; not taken from a page. */
const MADE: readonly (readonly [string, string])[] = [
  ['vrukshasana', 'vrksasana'],
  ['parivrutta trikonasana', 'parivrtta-trikonasana'],
  ['parivritta parshvakonasana', 'parivrtta-parsvakonasana'],
  ['adho mukha shwanasana', 'adho-mukha-svanasana'],
  ['Adho-Mukha', 'adho-mukha-svanasana'],
  ['adhomukhasvanasana', 'adho-mukha-svanasana'],
  ['pashchimottanasana', 'paschimottanasana'],
  ['paschimotanasana', 'paschimottanasana'],
  ['mareechyasana c', 'marichyasana-c'],
  ['marichyasana 4', 'marichyasana-d'],
  ['koormasana', 'kurmasana'],
  ['taadaasana', 'tadasana'],
  ['uthita trikonasana', 'utthita-trikonasana'],
  ['trikonasan', 'utthita-trikonasana'],
  ['padma asana', 'padmasana'],
  ['garudaasana', 'garudasana'],
  ['bharadwajasana', 'bharadvajasana'],
  ['astanga namaskara', 'ashtanga-namaskara'],
  ['Paścimottānāsana'.normalize('NFD'), 'paschimottanasana'],
  ['warrior 2', 'virabhadrasana-b'],
  ['warrior2', 'virabhadrasana-b'],
  ['virabhadrasana 1', 'virabhadrasana-a'],
  ['down dog', 'adho-mukha-svanasana'],
  ['childs pose', 'balasana'],
  ['tree', 'vrksasana'],
  ['halsana', 'halasana'],
  ['bhujagasana', 'bhujangasana'],
];

describe('the spellings of teachers', () => {
  it.each(SEEN)('%s writes %s', (_source, query, id) => {
    expect(idsFor(query)[0]).toBe(id);
  });

  it.each(MADE)('%s', (query, id) => {
    expect(idsFor(query)[0]).toBe(id);
  });
});

describe('every pose is found first by its own names', () => {
  const withoutAccents = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '');
  const namesOf = ({ id, name, sanskrit = '' }: PoseSpec): readonly string[] => [id, name, sanskrit, withoutAccents(sanskrit)];

  const wrong = (list: readonly PoseSpec[]): readonly string[] => list.flatMap((pose) =>
    namesOf(pose).filter((name) => searchPoses(name, list)[0] !== pose).map((name) => `${name}: ${pose.id}`));

  // Two poses are called Bridge Pose in the data: one by name, one by alias. Then the first in the list wins.
  it('in any order of the library, but for one name that two poses have', () => {
    expect([...new Set([...wrong(poses), ...wrong([...poses].reverse())])]).toEqual(['Bridge Pose: setu-bandhasana']);
  });
});
