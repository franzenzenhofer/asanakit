import { expect, test } from 'vitest';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import { type PoseSpec, solvePose } from '@franzenzenhofer/asanakit-engine';
import { gapToTrunk, type Hand, ON_TRUNK } from '../../scripts/hand-on-trunk.js';

const BOTH = ['handL', 'handR'] as const, LEFT = ['handL'] as const;

/** Which hands carry, hold or lie on the back, the sacrum, the hips or the waist, by the words of the asana. */
const ON_IT: Readonly<Record<string, readonly Hand[]>> = {
  'salamba-sarvangasana': BOTH, 'eka-pada-sarvangasana': BOTH, 'parsvaika-pada-sarvangasana': BOTH, 'parsva-halasana': BOTH,
  'parsva-sarvangasana': BOTH, 'parsva-urdhva-padmasana-in-sarvangasana': BOTH, 'uttana-padma-mayurasana': BOTH,
  'matsyasana-straight-legs': BOTH, 'prasarita-padottanasana-b': BOTH, 'utthita-hasta-padangusthasana-c': BOTH,
  'utthita-hasta-padangusthasana': LEFT, 'utthita-hasta-padangusthasana-b': LEFT,
};

/** Hands that are still too far off, with the gap in thousandths of stature. This list may only get shorter: a new asana never comes in here. */
const KNOWN: Readonly<Record<string, number>> = {
  'matsyasana-straight-legs handL': 44, 'matsyasana-straight-legs handR': 44,
  'parsva-halasana handL': 29,
  'utthita-hasta-padangusthasana handL': 36, 'utthita-hasta-padangusthasana-b handL': 28,
  'utthita-hasta-padangusthasana-c handL': 32, 'utthita-hasta-padangusthasana-c handR': 30,
};

/** Words that put a hand on the trunk. */
const SAYS_SO = /\b(?:hands?|palms?)\b[^.,]*\b(?:supports?|carry|carries|holds?|on|under|at) (?:the |your )?(?:(?:mid|lower|upper) )?(?:back|sacrum|waist|hips)\b/i;
/** "A shoulderstand without the hands at the back." */
const SAYS_NOT = ['salamba-sarvangasana-ii'];

const { poses } = bundledLibrary();
const named = (id: string): PoseSpec => {
  const pose = poses.get(id);
  if (pose === undefined) throw new Error(`No bundled asana "${id}"`);
  return pose;
};

const far = new Map(
  Object.entries(ON_IT).flatMap(([id, hands]) => {
    const skeleton = solvePose(named(id));
    return hands
      .map((hand) => [`${id} ${hand}`, gapToTrunk(skeleton, hand)] as const)
      .filter(([, gap]) => gap > ON_TRUNK)
      .map(([name, gap]) => [name, Math.round(gap * 1000)] as const);
  }),
);

test('a hand that carries the back or rests on the waist lies on it, and does not hang beside it', () => {
  expect([...far].filter(([name]) => !(name in KNOWN))).toEqual([]);
});

test('a hand that has been repaired is off the list, and none on it gets worse', () => {
  expect(Object.fromEntries(far)).toEqual(KNOWN);
});

test('every asana whose words put a hand on the trunk is asked', () => {
  const said = [...poses.values()].filter(({ description, cues }) => [description ?? '', ...cues].some((text) => SAYS_SO.test(text)));
  expect(said.map(({ id }) => id).filter((id) => !SAYS_NOT.includes(id)).sort()).toEqual(Object.keys(ON_IT).sort());
});
