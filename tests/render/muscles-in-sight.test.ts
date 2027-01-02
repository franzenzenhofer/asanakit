/** A muscle that a pose lists is in the picture wherever somebody at the camera would see it, also where it lies at the edge of the body. */
import { describe, expect, test } from 'vitest';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import {
  type CameraInput, MUSCLE_IDS, type MuscleEntry, type MuscleId, muscleAndSide, muscleSheets, parsePose, type PoseSpec, renderSvg, setInPicture, type Skeleton, solvePose, STYLES,
} from '@franzenzenhofer/asanakit-engine';
import { asanasFor, casesOf } from '../sample.js';
import { breathe } from './breathe.js';
import { bodyRounds, openPart, wayToCamera } from './open-skin.js';
import { pathContours } from './path-points.js';
import { unitsPerStature } from './picture-scale.js';

const { poses: library } = bundledLibrary();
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
  'simhasana-ii own hipFlexors': 'the abdominals lie over it, and leave crumbs of it',
  'simhasana-ii left hipFlexors': 'the abdominals lie over it, and leave crumbs of it',
  'simhasana-ii right hipFlexors': 'the abdominals lie over it, and leave crumbs of it',
  'parsva-sarvangasana left hipFlexors': 'the abdominals lie over it, and leave crumbs of it',
  'eka-pada-viparita-dandasana-i front erectorSpinae': 'trapezius and latissimus lie over it',
  'eka-pada-viparita-dandasana-i three-quarter erectorSpinae': 'trapezius and latissimus lie over it',
  'supta-trivikramasana front gluteusR': 'the seat lies behind the raised leg, and leaves a sliver',
  'upavistha-konasana-b own adductors': 'the hamstrings are stretched too, and lie over it',
  'upavistha-konasana-b front adductors': 'the hamstrings are stretched too, and lie over it',
  'gomukhasana front forearmFlexors': 'one forearm is behind the back, the other behind its own upper arm',
  'pincha-mayurasana back rotatorCuff': 'trapezius and latissimus lie over it, and leave a crumb of it',
  'salamba-sarvangasana back pectoralis': 'the chin is pressed to the chest, and the head is drawn over it',
  'marjaryasana front erectorSpinae': 'the trapezius is stretched too, and lies over it',
  'bhujangasana back erectorSpinae': 'trapezius and latissimus work, and leave a crumb of it',
  'salamba-bhujangasana back erectorSpinae': 'trapezius and latissimus work, and leave a crumb of it',
  'dwi-pada-viparita-dandasana three-quarter erectorSpinae': 'trapezius and latissimus lie over it',
  'adho-mukha-vrksasana three-quarter serratus': 'the latissimus lies over it',
  'ardha-sirsasana three-quarter serratus': 'the latissimus lies over it',
  'pincha-mayurasana three-quarter serratus': 'the latissimus lies over it',
  'paschimottanasana own erectorSpinae': 'the latissimus is stretched too, and leaves crumbs of it',
  'paschimottanasana-b own erectorSpinae': 'the latissimus is stretched too, and leaves crumbs of it',
  'upavistha-konasana front erectorSpinae': 'the back points at the camera, and the stripes would be hairlines',
  'baddha-konasana three-quarter adductors': 'the thigh points at the camera, and the stripes would be hairlines',
  'upavistha-konasana front adductors': 'the hamstrings are stretched too, and lie over it',
  'baddha-konasana-b front rectusAbdominis': 'between the arms and the floor the belly leaves a sliver',
  'gomukhasana own forearmFlexors': 'one forearm is behind the back, the other behind its own upper arm',
  'gomukhasana right forearmFlexors': 'one forearm is behind the back, the other behind its own upper arm',
  'gomukhasana three-quarter forearmFlexors': 'one forearm is behind the back, the other behind its own upper arm',
  'ardha-baddha-padma-paschimottanasana own bicepsL': 'the arm goes behind the back, and the trunk is drawn over it',
  'ardha-baddha-padma-paschimottanasana three-quarter bicepsL': 'the arm goes behind the back, and the trunk is drawn over it',
  'parsva-sukhasana right deltoidL': 'the head is drawn over it',
  'parsvaika-pada-sirsasana own adductorsR': 'the hamstrings are stretched too, and lie over it',
  'parsvaika-pada-sirsasana front adductorsR': 'the hamstrings are stretched too, and lie over it',
  'parsvaika-pada-sarvangasana own adductorsR': 'the hamstrings are stretched too, and lie over it',
  'parsvaika-pada-sarvangasana back adductorsR': 'the hamstrings are stretched too, and lie over it',
  'parsvaika-pada-sarvangasana own pectoralis': 'the chin is pressed to the chest, and the head is drawn over it',
  'parsvaika-pada-sarvangasana back pectoralis': 'the chin is pressed to the chest, and the head is drawn over it',
  'eka-pada-sarvangasana back pectoralis': 'the chin is pressed to the chest, and the head is drawn over it',
  'salamba-sirsasana-iii back forearmFlexors': 'the forearms stand in front of the face, and the head is drawn over them',
  'paschima-namaskarasana front forearmFlexors': 'the forearms are behind the back, and only their ends at the elbows come out',
  'janu-sirsasana-a own gluteus': 'seen along its stripes, which would be hairlines',
  'kurmasana own adductors': 'the hamstrings are stretched too, and lie over it',
  'upavistha-konasana-b top adductors': 'the hamstrings are stretched too, and lie over it',
  'anantasana three-quarter adductorsL': 'the hamstrings are stretched too, and lie over it',
  'utthita-trikonasana three-quarter adductorsR': 'the hamstrings are stretched too, and lie over it',
  'tittibhasana own hamstrings': 'the legs are behind the arms',
  'tittibhasana front hamstrings': 'the legs are behind the arms',
  'dwi-pada-sirsasana-b back adductors': 'the legs lie behind the arms and the head, and leave a sliver of it',
  'supta-padangusthasana-b back adductorsR': 'the head is drawn over the leg',
  'supta-padangusthasana-b three-quarter gluteusR': 'the seat lies behind the raised leg, and leaves a sliver',
  'garudasana left adductors': 'the other thigh lies over it',
  'garudasana right adductors': 'the other thigh lies over it',
  'ardha-chandrasana right adductorsR': 'the standing leg is seen behind the arm, and leaves a sliver',
  'parivrttaikapada-sirsasana front hipFlexorsR': 'the obliques work, and lie over it',
  'parivrttaikapada-sirsasana left hipFlexorsR': 'the obliques work, and lie over it',
  'upavistha-konasana-b own hipFlexors': 'the abdominals lie over it, and leave crumbs of it',
  'upavistha-konasana-b front hipFlexors': 'the abdominals lie over it, and leave crumbs of it',
  'upavistha-konasana-b three-quarter hipFlexors': 'the abdominals lie over it, and leave crumbs of it',
  'eka-pada-rajakapotasana front hipFlexorsL': 'the abdominals lie over it, and leave crumbs of it',
  'eka-pada-rajakapotasana left hipFlexorsL': 'the abdominals lie over it, and leave crumbs of it',
  'ustrasana front hipFlexors': 'the abdominals lie over it, and leave crumbs of it',
  'ustrasana top hipFlexors': 'the abdominals lie over it, and leave crumbs of it',
  'utthita-hasta-padangusthasana-c front hipFlexorsR': 'the abdominals lie over it, and leave crumbs of it',
  'utthita-hasta-padangusthasana-c three-quarter hipFlexorsR': 'the abdominals lie over it, and leave crumbs of it',
  'ardha-navasana top hipFlexors': 'the abdominals lie over it, and leave crumbs of it',
  'urdhva-prasarita-padasana top hipFlexors': 'the abdominals lie over it, and leave crumbs of it',
  'uttana-padasana three-quarter hipFlexors': 'the abdominals lie over it, and leave crumbs of it',
};

/** Poses whose own camera sees nothing of what they stretch, with the side it is on. */
const TURNED_AWAY: Readonly<Record<string, string>> = {
  agnistambhasana: 'gluteus: under the body, seen from the front',
  'ardha-salabhasana': 'hip and shin: on the floor',
  astavakrasana: 'gluteus: under the body, seen from above',
  'ashva-sanchalanasana': 'hip flexors: of the far leg',
  garudasana: 'rotator cuff: on the back, seen from the front',
  kukkutasana: 'gluteus and back: seen from the front, and the shins cover the thighs',
  makarasana: 'abdominals: on the floor, seen from above',
  padmasana: 'gluteus: under the body, and the shins cover the thighs',
  'parsva-bakasana': 'gluteus: on the far side',
  parvatasana: 'gluteus: under the body, seen from the front',
  'salabhasana-a': 'hip flexors: on the floor, and the arm lies beside them',
  'sanmukhi-mudra': 'gluteus: under the body, and the shins cover the thighs',
  sukhasana: 'gluteus: under the body, seen from the front',
  'supta-gomukhasana': 'gluteus: on the floor',
  tittibhasana: 'hamstrings: the legs are behind the arms',
  'urdhva-hastasana': 'latissimus: on the back, seen from the front',
  'urdhva-baddhanguliyasana': 'forearm flexors: the palms are turned up, and the inside of the forearms looks back',
  'utthita-parsvakonasana': 'calf: on the back of the leg, seen from the front',
  utpluthih: 'gluteus: under the body, and the shins cover the thighs',
};

const poses = asanasFor(import.meta.url, [...Object.keys(NOT_DRAWN), ...Object.keys(TURNED_AWAY)]);

describe.each(['own', 'front', 'back', 'left', 'right', 'top', 'three-quarter'] as const)('from %s', (view) => {
  test('every muscle of a pose that lies open along a third of its length is drawn', async () => {
    const camera = view === 'own' ? undefined : view;
    const missing: string[] = [];
    for (const pose of poses) {
      const drawn = drawnIn(pictureOf(pose, camera));
      missing.push(...openMuscles(pose, camera).filter((id) => !drawn.has(muscleAndSide(id).muscle)).map((id) => `${pose.id} ${view} ${id}`));
      await breathe();
    }
    expect(missing.sort()).toEqual(casesOf(poses, Object.keys(NOT_DRAWN)).filter((key) => key.split(' ')[1] === view).sort());
  });
});

/** Poses in which a part of the body is turned or folded so far that its muscle was lost, each looked at. */
const TURNED_FAR: Readonly<Record<string, readonly string[]>> = {
  deltoid: [
    'utkata-konasana own', 'viparita-virabhadrasana own', 'utthita-parsvakonasana own', 'parsva-sukhasana own', 'parivrtta-janu-sirsasana own',
    'vasisthasana own', 'hanumanasana back', 'ardha-salabhasana-b front',
    'prasarita-padottanasana-b own',
  ],
  gluteus: [
    'balasana back', 'adho-mukha-virasana back', 'paschimottanasana back', 'paschimottanasana-b back', 'paschimottanasana-d back',
    'ananda-balasana front', 'apanasana front', 'parivrtta-utkatasana back',
  ],
};

describe.each(Object.entries(TURNED_FAR))('%s', (entry, views) => {
  const { muscle, side } = muscleAndSide(entry as MuscleEntry);

  test.each(views)('is seen in %s', (view) => {
    const [id = '', camera] = view.split(' ');
    const pose = library.get(id) as PoseSpec;
    // Alone in the picture, so that only the side that is meant can be what is drawn.
    const listed = pose.muscles.stretched.some((each) => muscleAndSide(each).muscle === muscle) ? 'stretched' : 'engaged';
    const alone = side === 'both' ? pose : { ...pose, muscles: { engaged: [], stretched: [], [listed]: [entry as MuscleEntry] } };
    expect(drawnIn(pictureOf(alone, camera === 'own' ? undefined : (camera as CameraInput)))).toContain(muscle);
  });
});

test.each(['upavistha-konasana-b', 'uttana-padasana'])('of a deep muscle that others cover nothing is drawn instead of crumbs: the hip flexors of %s', (id) => {
  expect(drawnIn(pictureOf(library.get(id) as PoseSpec, undefined))).not.toContain('hipFlexors');
});

test.each(['agnistambhasana', 'sukhasana', 'utpluthih'])('where only the edge of the seat comes round to the front no stripes are drawn: the gluteus of %s', (id) => {
  const pose = library.get(id) as PoseSpec;
  expect(drawnIn(pictureOf(pose, undefined))).not.toContain('gluteus');
  expect(drawnIn(pictureOf(pose, 'back'))).toContain('gluteus');
});

test.each(['dhanurasana', 'ustrasana'])('a muscle that works while it is stretched shows both: the quadriceps of %s', (id) => {
  const svg = pictureOf(library.get(id) as PoseSpec, undefined);
  expect([drawnIn(svg, 'engaged').has('quadriceps'), drawnIn(svg, 'stretched').has('quadriceps')]).toEqual([true, true]);
  expect(svg.lastIndexOf('data-muscle="quadriceps" data-muscle-state="stretched"')).toBeGreaterThan(svg.indexOf('data-muscle="quadriceps" data-muscle-state="engaged"'));
});

test('a pose that stretches something shows it from its own camera, unless that is turned away', async () => {
  const silent: string[] = [];
  for (const pose of poses) {
    if (pose.muscles.stretched.length > 0 && drawnIn(pictureOf(pose, undefined), 'stretched').size === 0) silent.push(pose.id);
    await breathe();
  }
  expect(silent.sort()).toEqual(casesOf(poses, Object.keys(TURNED_AWAY)).sort());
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
