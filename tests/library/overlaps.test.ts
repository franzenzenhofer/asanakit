import { expect, test } from 'vitest';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import { solvePose } from '@franzenzenhofer/asanakit-engine';
import { tooDeep } from '../../scripts/overlaps.js';

/**
 * Asanas in which one part still goes too deep into another, with the depth in thousandths of stature. This list may only
 * get shorter: a new asana never comes in here. Ticket E14-29 repairs them.
 */
const KNOWN: Readonly<Record<string, number>> = {
  'ardha-baddha-padmottanasana': 36,
  bakasana: 56,
  'janu-sirsasana-c': 34,
  'marichyasana-a': 69,
  'marichyasana-b': 37,
  'marichyasana-c': 40,
  'marichyasana-d': 44,
  parsvottanasana: 58,
  pindasana: 40,
  'prasarita-padottanasana-b': 23,
  samasthiti: 35,
  sucirandhrasana: 28,
  'supta-kurmasana': 47,
  'supta-vajrasana': 48,
  'urdhva-padmasana': 43,
  'urdhva-prasarita-eka-padasana': 41,
  utpluthih: 39,
  'utthita-hasta-padangusthasana': 39,
  'viparita-virabhadrasana': 29,
};

const found = new Map(
  [...bundledLibrary().poses.values()].flatMap((pose) => {
    const [deepest] = tooDeep(solvePose(pose));
    return deepest === undefined ? [] : [[pose.id, { parts: deepest.parts.join(' in '), depth: Math.round(deepest.depth * 1000) }] as const];
  }),
);

test('no part of an asana goes through another, as an arm through a leg', () => {
  expect([...found].filter(([id]) => !(id in KNOWN))).toEqual([]);
});

test('an asana that has been repaired is off the list, and none on it gets worse', () => {
  const stale = Object.entries(KNOWN).filter(([id, depth]) => found.get(id)?.depth !== depth);
  expect(stale.map(([id, depth]) => ({ id, listed: depth, now: found.get(id) }))).toEqual([]);
});
