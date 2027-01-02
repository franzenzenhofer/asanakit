import { describe, expect, test } from 'vitest';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import { extractVariation, isVariation, serializePose, type PoseSpec } from '@franzenzenhofer/asanakit-engine';
import { files } from '@franzenzenhofer/asanakit-library';

const { poses, posesAsWritten } = bundledLibrary();

const wholePose = (id: string): PoseSpec => {
  const pose = poses.get(id);
  if (pose === undefined) throw new Error(`no pose ${id}`);
  return pose;
};

/** Which bundled pose is written as a variation, its base, and a bone that a correction of the base has to reach. */
const VARIATIONS = {
  'ardha-sirsasana': ['sirsasana', 'footL'],
  'ardha-salabhasana-b': ['ardha-salabhasana', 'thighR'],
  'baddha-hasta-sirsasana-b': ['sirsasana', 'thighL'],
  'baddha-hasta-sirsasana-c': ['sirsasana', 'thighL'],
  'baddha-hasta-sirsasana-d': ['sirsasana', 'thighL'],
  'baddha-konasana-a': ['baddha-konasana', 'thighL'],
  'baddha-konasana-b': ['baddha-konasana', 'thighL'],
  'baddha-utthita-parsvakonasana': ['utthita-parsvakonasana', 'shinR'],
  'baddha-virabhadrasana': ['virabhadrasana-a', 'thighR'],
  'eka-pada-sarvangasana': ['salamba-sarvangasana', 'upperArmL'],
  'eka-pada-setu-bandha-sarvangasana': ['setu-bandha-sarvangasana', 'upperArmL'],
  'eka-pada-urdhva-dhanurasana': ['urdhva-dhanurasana', 'upperArmL'],
  'eka-pada-viparita-dandasana-i': ['dwi-pada-viparita-dandasana', 'upperArmL'],
  'forearm-plank': ['phalakasana', 'thighL'],
  'janu-sirsasana-b': ['janu-sirsasana-a', 'spine'],
  'janu-sirsasana-c': ['janu-sirsasana-a', 'spine'],
  'maha-mudra': ['janu-sirsasana-a', 'thighR'],
  'makarasana-in-salabhasana': ['salabhasana', 'footL'],
  'marichyasana-c': ['marichyasana-a', 'thighL'],
  'mukta-hasta-sirsasana-b': ['sirsasana', 'thighL'],
  'mukta-hasta-sirsasana-c': ['sirsasana', 'thighL'],
  'niralamba-sarvangasana-i': ['salamba-sarvangasana', 'footL'],
  'niralamba-sarvangasana-ii': ['salamba-sarvangasana', 'footL'],
  'paschima-namaskarasana': ['samasthiti', 'thighL'],
  'parsva-dhanurasana': ['dhanurasana', 'thighL'],
  'parsvaika-pada-sarvangasana': ['salamba-sarvangasana', 'upperArmL'],
  'parsva-sukhasana': ['sukhasana', 'shinR'],
  'parvatasana': ['padmasana', 'shinR'],
  'paschimottanasana-b': ['paschimottanasana', 'spine'],
  'paschimottanasana-d': ['paschimottanasana', 'spine'],
  'pranamasana': ['samasthiti', 'footL'],
  'prasarita-padottanasana-ii': ['prasarita-padottanasana-b', 'thighL'],
  'salabhasana-a': ['salabhasana', 'footL'],
  'salabhasana-b': ['salabhasana', 'footL'],
  'salamba-sarvangasana-ii': ['salamba-sarvangasana', 'footL'],
  'salamba-sirsasana-ii': ['sirsasana', 'thighL'],
  'salamba-sirsasana-iii': ['sirsasana', 'thighL'],
  'sanmukhi-mudra': ['padmasana', 'thighL'],
  'sirsasana-head-lifted': ['sirsasana', 'thighL'],
  'supta-padangusthasana-b': ['supta-padangusthasana', 'footL'],
  'supta-vajrasana': ['baddha-padmasana', 'thighL'],
  'upavistha-konasana-b': ['upavistha-konasana', 'thighL'],
  'urdhva-baddhanguliyasana': ['samasthiti', 'footL'],
  'urdhva-padmasana-in-sirsasana': ['sirsasana', 'upperArmL'],
  'utthita-hasta-padangusthasana-b': ['utthita-hasta-padangusthasana', 'shinR'],
  'utthita-hasta-padangusthasana-c': ['utthita-hasta-padangusthasana', 'shinR'],
  'viparita-virabhadrasana': ['virabhadrasana-b', 'thighR'],
  'yoga-mudra': ['baddha-padmasana', 'thighL'],
} as const;

describe('a bundled variation', () => {
  test('is one of those that were decided on, each with its base', () => {
    const written = [...posesAsWritten.values()].filter(isVariation).map((pose) => [pose.id, pose.extends.id]);
    expect(Object.fromEntries(written)).toEqual(Object.fromEntries(Object.entries(VARIATIONS).map(([id, [base]]) => [id, base])));
  });

  test.each(Object.entries(VARIATIONS))('%s says only what differs, and takes bones from its base', (id, [base, bone]) => {
    const text = files.find(({ path }) => path.endsWith(`/${id}.pose.yaml`))?.text;
    expect(text).toBe(serializePose(extractVariation(wholePose(base), wholePose(id))));
    expect(text).not.toMatch(new RegExp(`^ +${bone}:`, 'm'));
  });
});
