import { describe, expect, test } from 'vitest';
import { expandSheet, isSymmetric, solvePose, type LandmarkId, type PoseSpec, type Vec3 } from '@franzenzenhofer/asanakit-engine';
import { bundledLibrary } from '@franzenzenhofer/asanakit';

/*
 * Which side is the right one: "Which side is right" in docs/library/references.md, measured on the solved figures. The
 * word `shows` alone proves nothing, because it can be wrong.
 */

const { poses, sheets } = bundledLibrary();
const asymmetric = [...poses.values()].filter((pose) => !isSymmetric(pose));

type Point = (id: LandmarkId) => Vec3;

const distance = (a: Vec3, b: Vec3): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** How far a bend goes: the closer the ankle is to the hip, the more the knee is bent. */
const legLength = (at: Point, side: 'L' | 'R'): number => distance(at(`hipJoint${side}`), at(`ankle${side}`));

/** How far a foot points out to its side and not to the front. */
const turnedOut = (at: Point, side: 'L' | 'R'): number => Math.abs(at(`toe${side}`)[0] - at(`ankle${side}`)[0]);

interface Rule {
  readonly rule: string;
  readonly isRight: (at: Point, pose: PoseSpec) => boolean;
  readonly ids: readonly string[];
}

/** How far a point lies from the middle between the shoulders towards the right one, on the floor. */
const towardsRightShoulder = (at: Point, id: LandmarkId): number => {
  const [left, right, point] = [at('shoulderL'), at('shoulderR'), at(id)];
  const [x, z] = [right[0] - left[0], right[2] - left[2]];
  return ((point[0] - (left[0] + right[0]) / 2) * x + (point[2] - (left[2] + right[2]) / 2) * z) / Math.hypot(x, z);
};

const RULES: readonly Rule[] = [
  {
    rule: 'the right leg is in front',
    isRight: (at) => at('ankleR')[2] > at('ankleL')[2] && at('kneeR')[2] > at('kneeL')[2],
    ids: [
      'parivrtta-trikonasana', 'parivrtta-parsvakonasana', 'parsvottanasana', 'virabhadrasana-a', 'high-lunge', 'anjaneyasana',
      'utthan-pristhasana', 'hanumanasana', 'eka-pada-rajakapotasana', 'eka-pada-koundinyasana', 'sukhasana',
      'ardha-hanumanasana', 'eka-pada-koundinyasana-i', 'baddha-virabhadrasana', 'ashva-sanchalanasana',
    ],
  },
  {
    rule: 'the right leg is in front, in a stance to the side: its foot points outward',
    isRight: (at) => turnedOut(at, 'R') > turnedOut(at, 'L'),
    ids: ['utthita-trikonasana', 'trikonasana-arm-over-ear', 'utthita-parsvakonasana', 'virabhadrasana-b', 'viparita-virabhadrasana', 'baddha-utthita-parsvakonasana'],
  },
  {
    rule: 'the right leg was in front and stands, the back leg has left the floor',
    isRight: (at) => at('ankleR')[1] < at('ankleL')[1],
    ids: ['ardha-chandrasana', 'virabhadrasana-c'],
  },
  {
    rule: 'the right leg is lifted',
    isRight: (at) => at('ankleR')[1] > at('ankleL')[1],
    ids: [
      'utthita-hasta-padangusthasana', 'utthita-hasta-padangusthasana-b', 'utthita-hasta-padangusthasana-c',
      'supta-padangusthasana', 'supta-padangusthasana-b', 'natarajasana',
      'urdhva-prasarita-eka-padasana', 'dandayamana-bharmanasana', 'garudasana', 'ardha-salabhasana', 'ardha-salabhasana-b', 'svarga-dvijasana',
      'eka-pada-sirsasana', 'eka-pada-sirsasana-b', 'eka-pada-setu-bandha-sarvangasana',
      'eka-pada-urdhva-dhanurasana', 'eka-pada-viparita-dandasana-i', 'supta-trivikramasana',
    ],
  },
  {
    rule: 'the right leg is the bent one',
    isRight: (at) => legLength(at, 'R') < legLength(at, 'L'),
    ids: [
      'janu-sirsasana-a', 'janu-sirsasana-b', 'janu-sirsasana-c', 'ardha-baddha-padmottanasana', 'parivrtta-janu-sirsasana', 'triang-mukha-eka-pada-paschimottanasana',
      'ardha-baddha-padma-paschimottanasana', 'vrksasana', 'parighasana', 'skandasana', 'supta-matsyendrasana', 'camatkarasana',
      'krounchasana', 'maha-mudra', 'vatayanasana', 'parighasana-b', 'akarna-dhanurasana',
    ],
  },
  {
    rule: 'the right knee is up, or on top',
    isRight: (at) => at('kneeR')[1] > at('kneeL')[1],
    ids: ['marichyasana-a', 'marichyasana-b', 'marichyasana-c', 'marichyasana-d', 'ardha-matsyendrasana', 'gomukhasana', 'gomukhasana-a', 'agnistambhasana'],
  },
  {
    rule: 'the right foot was folded first and lies below the left one',
    isRight: (at) => at('ankleR')[1] < at('ankleL')[1],
    ids: ['padmasana', 'matsyasana', 'garbha-pindasana', 'kukkutasana', 'baddha-padmasana', 'yoga-mudra', 'utpluthih', 'parvatasana', 'supta-vajrasana', 'sanmukhi-mudra'],
  },
  {
    rule: 'the right foot was folded first and lies below the left one, upside down: above it',
    isRight: (at) => at('ankleR')[1] > at('ankleL')[1] && at('hipCenter')[1] > at('chest')[1],
    ids: ['urdhva-padmasana', 'pindasana', 'uttana-padma-mayurasana'],
  },
  {
    rule: 'the right foot was folded last and lies on the left one, before it',
    isRight: (at) => at('ankleR')[1] > at('ankleL')[1] && at('ankleR')[2] > at('ankleL')[2],
    ids: ['siddhasana'],
  },
  {
    rule: 'the right ankle is crossed over the left thigh',
    isRight: (at) => at('ankleR')[0] > at('kneeL')[0] && at('ankleL')[0] > 0,
    ids: ['sucirandhrasana'],
  },
  {
    rule: 'the trunk turns to the right',
    isRight: (_at, pose) => pose.expect.some(({ twist = 0 }) => twist < 0),
    ids: ['parivrtta-utkatasana', 'bharadvajasana', 'bharadvajasana-ii', 'parsva-bakasana', 'jathara-parivartanasana', 'parivrtta-paschimottanasana'],
  },
  { rule: 'the right thigh is crossed over the left one, nearer to the trunk', isRight: (at) => at('kneeR')[2] < at('kneeL')[2] && at('ankleR')[0] > at('ankleL')[0], ids: ['supta-gomukhasana'] },
  { rule: 'the body lies on its right side', isRight: (at) => at('shoulderR')[1] < at('shoulderL')[1] && at('hipJointR')[1] < at('hipJointL')[1], ids: ['anantasana', 'parsva-dhanurasana'] },
  {
    rule: 'both shins are behind the neck, the right one further out',
    isRight: (at) => distance(at('ankleR'), at('neckBase')) > distance(at('ankleL'), at('neckBase')),
    ids: ['dwi-pada-sirsasana', 'dwi-pada-sirsasana-b'],
  },
  {
    rule: 'the right foot was folded first, and the left one lies between it and the trunk',
    isRight: (at) => distance(at('ankleR'), at('chest')) > distance(at('ankleL'), at('chest')),
    ids: ['karandavasana'],
  },
  { rule: 'the right foot was folded first, and above the floor the left shin lies under it', isRight: (at) => at('ankleR')[1] > at('ankleL')[1], ids: ['simhasana-ii'] },
  { rule: 'the right shin is crossed over the left one', isRight: (at) => at('ankleR')[1] > at('ankleL')[1] && at('ankleR')[0] > at('ankleL')[0], ids: ['lolasana', 'simhasana'] },
  { rule: 'the trunk leans to the right, over the right hand', isRight: (at) => at('chest')[0] < at('hipCenter')[0] && at('handTipR')[1] < at('handTipL')[1], ids: ['parsva-sukhasana'] },
  {
    rule: 'the feet are crossed, the right one on top',
    isRight: (at) => at('ankleR')[1] > at('ankleL')[1] && at('ankleR')[0] > at('ankleL')[0],
    ids: ['bhujapidasana', 'supta-kurmasana'],
  },
  { rule: 'the right hand carries', isRight: (at) => at('wristR')[1] < at('wristL')[1], ids: ['vasisthasana'] },
  { rule: 'the legs are round the right arm', isRight: (at) => at('kneeL')[0] < 0 && at('kneeR')[0] < 0, ids: ['astavakrasana'] },
  { rule: 'the right arm goes across under the left one', isRight: (at) => at('wristR')[0] > at('shoulderL')[0], ids: ['parsva-balasana'] },
  { rule: 'the right hand is on top and holds the left wrist', isRight: (at) => at('handTipR')[1] > at('handTipL')[1] && at('handTipR')[0] > at('handTipL')[0], ids: ['paschimottanasana-d'] },
  { rule: 'the right arm is crossed on top, further from the chest', isRight: (at) => at('elbowR')[1] > at('elbowL')[1] && at('handTipR')[0] > at('handTipL')[0], ids: ['setu-bandhasana'] },
  { rule: 'upside down, the hips turn to the right and the head stays', isRight: (at) => at('hipJointR')[2] < at('hipJointL')[2] && at('hipCenter')[1] > at('chest')[1], ids: ['parsva-sirsasana', 'parivrttaikapada-sirsasana'] },
  { rule: 'upside down, the right leg has come down', isRight: (at) => at('ankleR')[1] < at('hipJointR')[1] && at('ankleL')[1] > at('hipJointL')[1], ids: ['eka-pada-salamba-sirsasana', 'parsvaika-pada-sirsasana', 'eka-pada-sarvangasana', 'parsvaika-pada-sarvangasana'] },
  { rule: 'upside down, both legs have gone to the right', isRight: (at) => Math.min(towardsRightShoulder(at, 'ankleL'), towardsRightShoulder(at, 'ankleR')) > 0, ids: ['parsva-halasana', 'parsva-sarvangasana', 'parsva-urdhva-padmasana-in-sarvangasana'] },
  { rule: 'the right foot was folded first, and the left shin lies in front', isRight: (at) => at('kneeL')[2] + at('ankleL')[2] > at('kneeR')[2] + at('ankleR')[2], ids: ['goraksasana', 'urdhva-padmasana-in-sirsasana'] },
  { rule: 'the right foot was folded first, and with the thighs folded down the left shin lies behind', isRight: (at) => at('kneeL')[2] + at('ankleL')[2] < at('kneeR')[2] + at('ankleR')[2], ids: ['pindasana-in-sirsasana'] },
  { rule: 'the right forearm is in front, further from the face', isRight: (at) => at('wristR')[2] > at('wristL')[2] && at('headCenter')[2] < at('wristL')[2], ids: ['baddha-hasta-sirsasana-b'] },
  { rule: 'the right forearm is on top', isRight: (at) => at('handTipR')[1] > at('handTipL')[1], ids: ['makarasana'] },
];

describe('every asymmetric bundled pose shows its right side', () => {
  test('and says so', () => {
    expect(asymmetric.filter(({ shows }) => shows !== 'right').map(({ id }) => id)).toEqual([]);
  });

  // A new asymmetric pose fails here until somebody has said which side of it is the right one.
  test('and has a rule for which side that is', () => {
    expect(RULES.flatMap(({ ids }) => ids).sort()).toEqual(asymmetric.map(({ id }) => id).sort());
  });

  test.each(RULES)('$rule', ({ isRight, ids }) => {
    const shown = asymmetric.filter(({ id }) => ids.includes(id));
    const wrong = shown.filter((pose) => {
      const { landmarks } = solvePose(pose);
      return !isRight((id) => landmarks[id], pose);
    });
    expect(wrong.map(({ id }) => id)).toEqual([]);
  });
});

const bothSides = [...sheets.values()].flatMap((sheet) => sheet.sections.flatMap((section) =>
  section.steps.filter(({ side }) => side === 'both').map((step) => ({ sheet, section, step }))));

test('a step of a bundled sheet with both sides prints R, the figure as it is authored, and then L', () => {
  expect(bothSides.length).toBeGreaterThan(0);
  for (const { sheet, section, step } of bothSides) {
    const drawn = expandSheet({ ...sheet, sections: [{ ...section, steps: [step] }] });
    expect(drawn.map(({ side }) => side), step.pose).toEqual(['right', 'left']);
    expect(drawn[0]?.pose, step.pose).toEqual(poses.get(step.pose));
  }
});
