/** A muscle that a pose lists is in the picture wherever somebody at the camera would see it, also where it lies at the edge of the body. */
import { describe, expect, test } from 'vitest';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import {
  type CameraInput, MUSCLE_IDS, type MuscleEntry, type MuscleId, muscleAndSide, muscleSheets, parsePose, type PoseSpec, renderSvg, setInPicture, type Skeleton, solvePose, STYLES,
} from '@franzenzenhofer/asanakit-engine';
import { breathe } from './breathe.js';
import { bodyRounds, openPart, wayToCamera } from './open-skin.js';
import { pathContours } from './path-points.js';
import { unitsPerStature } from './picture-scale.js';

const poses = [...bundledLibrary().poses.values()];
const STYLE = STYLES.anatomy;

/** The camera of the pose itself is undefined. */
const pictureOf = (pose: PoseSpec, camera: CameraInput | undefined): string => renderSvg(pose, { style: 'anatomy', ...(camera === undefined ? {} : { camera }) });

const drawnIn = (svg: string, state = '\\w+'): Set<string> =>
  new Set([...svg.matchAll(new RegExp(`data-muscle="(\\w+)" data-muscle-state="${state}"`, 'g'))].map(([, id]) => muscleAndSide(id as MuscleEntry).muscle));

/** The whole sheets of a muscle that works: every second one is the ground under it. */
const sheetsOf = (skeleton: Skeleton, id: MuscleEntry): ReturnType<typeof muscleSheets> =>
  muscleSheets(skeleton, STYLE, { engaged: [id], stretched: [] }).filter((_, i) => i % 2 === 1);

const LEAST_SHARE = 1 / 3;
/** In statures: what looks shorter than this has no room for two stripes that can be told apart. */
const LEAST_LENGTH = 0.04;

const openMuscles = (pose: PoseSpec, camera: CameraInput | undefined): MuscleEntry[] => {
  const skeleton = setInPicture(solvePose(pose), STYLE, pose);
  const [rounds, toCamera] = [bodyRounds(skeleton), wayToCamera(camera ?? pose.camera)];
  return [...pose.muscles.engaged, ...pose.muscles.stretched].filter((id) => sheetsOf(skeleton, id).some((sheet) => {
    const { share, length } = openPart(sheet, rounds, toCamera, skeleton.scale);
    return share >= LEAST_SHARE && length >= LEAST_LENGTH;
  }));
};

/** What lies open in space and is not in the picture, with the reason. */
const NOT_DRAWN: Readonly<Record<string, string>> = {
  'vajrasana own tibialisAnterior': 'the line of the thigh and the floor leave a sliver of the shin',
  'vajrasana left tibialisAnterior': 'the line of the thigh and the floor leave a sliver of the shin',
  'vajrasana right tibialisAnterior': 'the line of the thigh and the floor leave a sliver of the shin',
  'anantasana right adductorsL': 'the line of the arm beside it leaves a sliver',
  'gomukhasana own forearmFlexors': 'one forearm is behind the back, the other behind its own upper arm',
  'gomukhasana front forearmFlexors': 'one forearm is behind the back, the other behind its own upper arm',
  'gomukhasana back forearmFlexors': 'the forearms cross the hands and the head',
  'gomukhasana right forearmFlexors': 'one forearm is behind the back, the other behind its own upper arm',
  'gomukhasana three-quarter forearmFlexors': 'one forearm is behind the back, the other behind its own upper arm',
  'ardha-baddha-padma-paschimottanasana own bicepsL': 'the arm goes behind the back, and the trunk is drawn over it',
  'ardha-baddha-padma-paschimottanasana three-quarter bicepsL': 'the arm goes behind the back, and the trunk is drawn over it',
  'ardha-baddha-padma-paschimottanasana front forearmFlexorsR': 'the foot that it holds is drawn over it',
  'purvottanasana three-quarter biceps': 'deltoid and triceps work, and they are laid over it',
  'baddha-konasana-b three-quarter adductors': 'the line of the arm leaves a sliver',
  'baddha-padmasana left latissimus': 'the arm behind the back leaves a sliver',
  'supta-kurmasana own trapezius': 'the crossed shins leave less than two stripes',
  'supta-kurmasana back erectorSpinae': 'the crossed shins leave less than two stripes',
  'marichyasana-c right pectoralisR': 'knee and arm leave less than two stripes',
  'camatkarasana own deltoidL': 'the head is drawn over it',
  'camatkarasana right deltoidL': 'the head is drawn over it',
  'camatkarasana front forearmFlexorsL': 'the arm points at the camera',
  'virabhadrasana-b top gastrocnemiusL': 'the line of the shin leaves a sliver',
  'salamba-sarvangasana front trapezius': 'the spinal erectors work, and they are laid over it',
};

describe.each(['own', 'front', 'back', 'left', 'right', 'top', 'three-quarter'] as const)('from %s', (view) => {
  test('every muscle of a pose that lies open along a third of its length is drawn', async () => {
    const camera = view === 'own' ? undefined : view;
    const missing: string[] = [];
    for (const pose of poses) {
      const drawn = drawnIn(pictureOf(pose, camera));
      missing.push(...openMuscles(pose, camera).filter((id) => !drawn.has(muscleAndSide(id).muscle)).map((id) => `${pose.id} ${view} ${id}`));
      await breathe();
    }
    expect(missing.sort()).toEqual(Object.keys(NOT_DRAWN).filter((key) => key.split(' ')[1] === view).sort());
  });
});

/** Poses whose own camera sees nothing of what they stretch, with the side it is on. */
const TURNED_AWAY: Readonly<Record<string, string>> = {
  agnistambhasana: 'gluteus: under the body, seen from the front',
  'ardha-salabhasana': 'hip and shin: on the floor',
  astavakrasana: 'gluteus and hamstrings: under the legs, seen from above',
  garudasana: 'rotator cuff: on the back, seen from the front',
  kukkutasana: 'gluteus and back: seen from the front, and the shins cover the thighs',
  makarasana: 'abdominals: on the floor, seen from above',
  padmasana: 'gluteus: under the body, and the shins cover the thighs',
  'parsva-bakasana': 'gluteus: on the far side',
  sukhasana: 'gluteus: under the body, seen from the front',
  'supta-gomukhasana': 'gluteus: on the floor',
  'urdhva-hastasana': 'latissimus: on the back, seen from the front',
  utpluthih: 'gluteus: under the body, and the shins cover the thighs',
  'utthita-parsvakonasana': 'calf: on the far side of the leg',
  vasisthasana: 'calves: on the far side of the legs',
};

test('a pose that stretches something shows it from its own camera, unless that is turned away', async () => {
  const silent: string[] = [];
  for (const pose of poses) {
    if (pose.muscles.stretched.length > 0 && drawnIn(pictureOf(pose, undefined), 'stretched').size === 0) silent.push(pose.id);
    await breathe();
  }
  expect(silent.sort()).toEqual(Object.keys(TURNED_AWAY).sort());
});

describe.each(['L', 'R'] as const)('standing, a muscle of the side %s alone', (side) => {
  const cameras: CameraInput[] = [side === 'L' ? 'left' : 'right', 'front', 'back'];

  /** The arm that hangs lies over the side of the ribs, so there it is lifted. */
  const ARMS: Partial<Record<MuscleId, string>> = { serratus: 'joints: { upperArmL: { abduct: 90 }, upperArmR: { abduct: 90 } }' };

  /** How wide and how long what is drawn of it is, in statures. */
  const sizeIn = (pose: PoseSpec, camera: CameraInput): readonly number[] => {
    const [svg, scale] = [pictureOf(pose, camera), unitsPerStature(pose, { style: 'anatomy', camera })];
    const points = [...svg.matchAll(/<path data-muscle="[^"]+"[^>]* d="([^"]+)"/g)].flatMap(([, d = '']) => pathContours(d).flat());
    if (points.length === 0) return [0, 0];
    const extent = (axis: 0 | 1): number => Math.max(...points.map((p) => p[axis])) - Math.min(...points.map((p) => p[axis]));
    return [extent(0) / scale, extent(1) / scale].sort((a, b) => a - b);
  };

  test.each(['engaged', 'stretched'] as const)('is seen from that side, from the front or from behind, large enough to be read, when it is %s', (state) => {
    const unseen = MUSCLE_IDS.filter((muscle) => {
      const id = muscle === 'rectusAbdominis' ? muscle : `${muscle}${side}`;
      const pose = parsePose(`asanakit: 4\nkind: pose\nid: sample\nname: Sample\nfigure: { ${ARMS[muscle] ?? ''} }\nmuscles: { ${state}: [${id}] }\n`);
      return !cameras.some((camera) => {
        const [width = 0, length = 0] = sizeIn(pose, camera);
        return width >= 0.008 && length >= 0.025;
      });
    });
    expect(unseen).toEqual([]);
  });
});
