import { expect, test } from 'vitest';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import { solvePose } from '@franzenzenhofer/asanakit-engine';
import { outsideBase } from '../../scripts/balance.js';

/**
 * Asanas that would fall over, with how far their weight is outside what carries them, in thousandths of stature. This list may
 * only get shorter: a new asana never comes in here. Ticket E14-30 repairs them.
 */
const KNOWN: Readonly<Record<string, number>> = {
  'ardha-baddha-padmottanasana': 33,
  'baddha-utthita-parsvakonasana': 61,
  'baddha-virabhadrasana': 14,
  'eka-pada-koundinyasana-i': 17,
  'svarga-dvijasana': 32,
  'utkata-konasana': 89,
  'utthita-hasta-padangusthasana': 71,
  'utthita-hasta-padangusthasana-b': 122,
  'utthita-hasta-padangusthasana-c': 63,
  'virabhadrasana-c': 64,
  vrksasana: 69,
};

const found = new Map(
  [...bundledLibrary().poses.values()].flatMap((pose) => {
    const off = outsideBase(solvePose(pose));
    return off === 0 ? [] : [[pose.id, Math.round(off * 1000)] as const];
  }),
);

test('the weight of every asana is over what carries it', () => {
  expect([...found].filter(([id]) => !(id in KNOWN))).toEqual([]);
});

test('an asana that has been repaired is off the list, and none on it gets worse', () => {
  const stale = Object.entries(KNOWN).filter(([id, off]) => found.get(id) !== off);
  expect(stale.map(([id, off]) => ({ id, listed: off, now: found.get(id) }))).toEqual([]);
});
