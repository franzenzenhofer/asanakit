import { describe, expect, it } from 'vitest';
import { completePose, FormatError, parseDocument, type PoseSpecInput } from './index.js';

const messageOf = (read: () => unknown): string => {
  try {
    read();
  } catch (error) {
    if (error instanceof FormatError) return error.message;
    throw error;
  }
  return 'nothing is wrong';
};

const LANDMARKS = 'hipCenter, waist, chest, neckBase, headCenter, headTop, '
  + 'and with L or R at the end shoulder, elbow, wrist, handTip, hipJoint, knee, ankle, toe';
const BONES = 'pelvis, spine, thorax, neck, head, and with L or R at the end clavicle, upperArm, forearm, hand, hip, thigh, shin, foot';
const JOINT_KEYS = 'flex, extend, abduct, adduct, twist, externalRotation, internalRotation';

const POSE_KEYS = 'asanakit, kind, id, name, sanskrit, translation, aliases, family, difficulty, description, tags, breath, '
  + 'drishti, cues, shows, contact, expect, figure, props, annotations, muscles, camera, '
  + 'counterposes, cautions, modifications, references, review, source, derivedFrom, updated, by';

const TREE = ['asanakit: 3', 'kind: pose', 'id: tree', 'name: Tree'];

/** Files as people and AIs write them, and all that asanakit says about each. */
const BROKEN: readonly (readonly [what: string, file: readonly string[], problems: readonly string[]])[] = [
  ['a misspelled key beside a wrong value in one joint', [
    ...TREE, 'figure:', '  joints:', '    upperArmL: { abducton: 90, twist: ninety }',
  ], [
    `figure.joints.upperArmL.abducton (line 7): ${'the format has no such key'}; did you mean "abduct"? Allowed: ${JOINT_KEYS}`,
    'figure.joints.upperArmL.twist (line 7): this must be a number from -360 to 360, not the text "ninety"',
  ]],
  ['joints that bend at the knee instead of moving the shin', [
    ...TREE, 'figure:', '  joints:', '    kneeL: 90', '    kneecapR: 90',
  ], [
    'figure.joints.kneeL (line 7): the format has no such key; did you mean "shinL"?',
    `figure.joints.kneecapR (line 8): the format has no such key; allowed: ${BONES}`,
  ]],
  ['keys in the wrong map', [
    ...TREE, 'joints: { spine: 10 }', 'figure:', '  yaw: 90', '  camera: side', '  shinL: 40',
  ], [
    'joints (line 5): the format has no such key here; it belongs in "figure"',
    'figure.yaw (line 7): the format has no such key here; it belongs in "figure.root"',
    'figure.camera (line 8): the format has no such key here; it belongs at the top of the document',
    'figure.shinL (line 9): the format has no such key here; it belongs in "figure.joints" or in "figure.aim"',
  ]],
  ['a camera that is no preset', [...TREE, 'camera: frnt'], [
    'camera (line 5): there is no "frnt" here; did you mean "front"? Allowed: front, back, left, right, side, three-quarter, top, bottom',
  ]],
  ['a camera given as a map with two mistakes', [...TREE, 'camera:', '  azimuth: 400', '  zoom: 2'], [
    'camera.azimuth (line 6): this must be a number from -360 to 360, not 400',
    'camera.zoom (line 7): the format has no such key; allowed: azimuth, elevation, roll',
  ]],
  ['words that are not on their list', [
    ...TREE, 'breath: knitting', 'contact: [toeL, footR, ankelL, moon]',
  ], [
    'breath (line 5): there is no "knitting" here; allowed: inhale, exhale, hold, free',
    'contact.1 (line 6): there is no "footR" here; did you mean "toeR" or "ankleR"?',
    'contact.2 (line 6): there is no "ankelL" here; did you mean "ankleL"?',
    `contact.3 (line 6): there is no "moon" here; allowed: ${LANDMARKS}`,
  ]],
  ['a drishti that is not spelled like the list', [...TREE, 'drishti: nasagrai'], [
    'drishti (line 5): there is no "nasagrai" here; did you mean "nasagra"? Allowed: nasagra, bhrumadhya, nabhi, angustha-madhya, hastagra, padayoragra, parsva, urdhva',
  ]],
  ['props and annotations', [
    ...TREE, 'props:', '  - type: matt', '  - width: 1', '  - type: block', '    at: kneL', '    size: 2',
    'annotations:', '  - { type: line, from: [0, 1], to: toeL }', '  - { type: label, at: toeL, text: Toe, offset: [0, 1, 2] }',
  ], [
    'props.0.type (line 6): there is no "matt" here; did you mean "mat"? Allowed: ground, mat, block, strap, wall, bolster, chair, blanket',
    'props.1.type (line 7): this is missing; it must be one of these words: ground, mat, block, strap, wall, bolster, chair, blanket',
    'props.2.at (line 9): there is no "kneL" here; did you mean "kneeL"?',
    'props.2.size (line 10): the format has no such key; allowed: type, at, rotation, width, height',
    `annotations.0.from (line 12): this must be one of these words: ${LANDMARKS}, not a list`,
    'annotations.1.offset (line 13): this must be a list of two numbers, and it has 3',
  ]],
  ['values YAML reads in another way than their author', [
    ...TREE, 'sanskrit: 108', 'cues:', '  - Press: the floor', 'tags: standing', 'translation:', 'figure: { grounded: yes }',
  ], [
    'sanskrit (line 5): this must be text, not 108. Put it in quotes: "108"',
    'cues.0 (line 7): this must be text, not a map. A text with a colon and a space in it needs quotes',
    'tags (line 8): this must be a list, not the text "standing". Write [standing]',
    'translation (line 9): there is no value; this must be text. A text that starts with # needs quotes',
    'figure.grounded (line 10): this must be true or false, not the text "yes"',
  ]],
  ['a key for the English name, and other names that are no text', [
    ...TREE, 'english: Tree Pose', 'translation: [Tree]', 'aliases: [Vriksasana, ""]',
  ], [
    `english (line 5): the format has no such key; allowed: ${POSE_KEYS}`,
    'translation (line 6): this must be text, not a list',
    'aliases.1 (line 7): this text is empty; write at least one letter',
  ]],
  ['one prop and one name where lists of them belong', [...TREE, 'props: mat', 'contact: toeL', 'annotations: [toeL]'], [
    'props (line 5): this must be a list, not the text "mat"',
    'contact (line 6): this must be a list, not the text "toeL". Write [toeL]',
    'annotations.0 (line 7): this must be a map with a type, such as { type: angle }; types: angle, line, plumb, arrow, label, point, not the text "toeL"',
  ]],
  ['a head that is not finished', ['asanakit: 3', 'kind: pose', 'id: Tree Pose', 'difficulty: 2.5'], [
    'name (line 1): this is missing; it must be text that is not empty',
    'id (line 3): "Tree Pose" is no id; use small letters, digits and single hyphens between them, such as "tree-pose"',
    'difficulty (line 4): this must be a whole number from 1 to 5, not 2.5',
  ]],
  ['a bone that is told two things', [
    ...TREE, 'figure:', '  joints: { shinL: 40 }', '  aim: { shinL: { elevation: -90, azimuth: 30 } }',
  ], [
    'figure.joints.shinL (line 6): "shinL" is given in both "joints" and "aim". The direction would win and the joint value would do nothing, so give one or the other.',
    'figure.aim.shinL.azimuth (line 7): "shinL" points straight down (elevation -90), so its azimuth of 30 does nothing and is discarded. Set azimuth to 0 and use "twist" to say which way it faces.',
  ]],
  ['a sheet with a step and a pose that are wrong', [
    'asanakit: 3', 'kind: sheet', 'id: monday', 'name: Monday', 'print: { columns: 9 }', 'sections:', '  - name: All', '    steps:',
    '      - { pose: tree, side: lefft }', '      - { count: 5 }', 'poses:', '  - { id: tree, name: Tree, drishit: nasagra }',
  ], [
    'print.columns (line 5): this must be a whole number from 1 to 8, not 9',
    'sections.0.steps.0.side (line 9): there is no "lefft" here; did you mean "left"? Allowed: left, right, both, none',
    'sections.0.steps.1.pose (line 10): this is missing; it must be an id such as "tree-pose"',
    'poses.0.drishit (line 12): the format has no such key; did you mean "drishti"?',
  ]],
  ['text that is no YAML', [...TREE, 'description: Stand: on one leg'], [
    'line 5, column 14: a key cannot start inside a value; put a text with a colon and a space in quotes, and do not indent the next line further than this one',
  ]],
];

describe('what asanakit says about a broken file', () => {
  it.each(BROKEN)('%s', (_what, file, problems) => {
    const expected = [`tree.pose.yaml: ${problems.length} problem(s)`, ...problems.map((problem) => `  - ${problem}`)];
    expect(messageOf(() => parseDocument(`${file.join('\n')}\n`, 'tree.pose.yaml'))).toBe(expected.join('\n'));
  });
});

describe('a problem', () => {
  const problemsOf = (read: () => unknown): FormatError['problems'] => {
    try {
      read();
    } catch (error) {
      if (error instanceof FormatError) return error.problems;
      throw error;
    }
    return [];
  };

  it('is data: the place, the code, what was found, what is allowed and what is near', () => {
    expect(problemsOf(() => parseDocument([...TREE, 'figure:', '  joints: { shinnL: 9 }', 'breath: exhail'].join('\n'), 'a'))).toMatchObject([
      { path: ['figure', 'joints', 'shinnL'], line: 6, column: 13, code: 'unknown-key', received: 'shinnL', nearest: ['shinL'], belongs: [] },
      {
        path: ['breath'], line: 7, column: 1, code: 'unknown-word', received: 'exhail', nearest: ['exhale'],
        allowed: { what: 'words', words: ['inhale', 'exhale', 'hold', 'free'] },
      },
    ]);
  });

  it('has no line in a document that never was a text, and says nothing about one', () => {
    const pose = { asanakit: 3, kind: 'pose', id: 'tree', name: 'Tree', difficulty: 9 } satisfies PoseSpecInput;
    const [problem] = problemsOf(() => completePose(pose));
    expect(problem).toEqual({
      code: 'out-of-range', path: ['difficulty'], received: 9, allowed: { what: 'number', whole: true, min: 1, max: 5 },
      message: 'difficulty: this must be a whole number from 1 to 5, not 9',
    });
  });
});
