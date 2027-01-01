import { describe, expect, test } from 'vitest';
import { validatePose } from './validate.js';
import { parsePose } from '../format/index.js';

const pose = (body: string) => parsePose(`asanakit: 4\nkind: pose\nid: t\nname: T\n${body}`, 't.pose.yaml');

const codes = (body: string): string[] => validatePose(pose(body)).map((i) => i.code);

/** Only what lint says about joints: a bent limb may also lift the figure off a contact point. */
const jointIssues = (body: string): { severity: string; message: string }[] =>
  validatePose(pose(body))
    .filter((i) => i.code.startsWith('joint-'))
    .map(({ severity, message }) => ({ severity, message }));

const authored = (joint: string): ReturnType<typeof jointIssues> => jointIssues(`figure:\n  joints:\n    ${joint}\n`);

const severities = (joint: string): string[] => authored(joint).map((i) => i.severity);

describe('validatePose - authored joints against the range table', () => {
  test('a neutral standing figure is anatomically clean', () => {
    expect(validatePose(pose(''))).toEqual([]);
  });

  test.each([
    ['upperArmL: { flex: 300 }', 'left shoulder ("upperArmL"): flexion of 300°'],
    ['spine: { flex: 200 }', 'lower back ("spine"): flexion of 200°'],
    ['thighR: { abduct: -170 }', 'right hip ("thighR"): adduction of 170°'],
    ['shinL: -40', 'left knee ("shinL"): extension of 40°'],
    ['shinL: 175', 'left knee ("shinL"): flexion of 175°'],
    ['forearmR: -40', 'right elbow ("forearmR"): extension of 40°'],
    ['forearmL: { externalRotation: 60 }', 'left forearm ("forearmL"): supination of 60°'],
  ])('%s is an error that names joint, movement and value', (joint, start) => {
    const issues = authored(joint);
    expect(issues.map((i) => i.severity)).toEqual(['error']);
    expect(issues[0]?.message.startsWith(start), issues[0]?.message).toBe(true);
  });

  test('the message gives the allowed range in the words of the joint', () => {
    expect(authored('shinL: 175')[0]?.message).toBe(
      'left knee ("shinL"): flexion of 175° is far outside the range of a trained body, 8° extension to 160° flexion.',
    );
  });

  test('a warning says trained, not normal, and leaves out "far"', () => {
    expect(authored('thighL: { twist: 78 }')[0]?.message).toBe(
      'left hip ("thighL"): external rotation of 78° is outside the range of a trained body, 65° internal rotation to 75° external rotation.',
    );
  });

  test('a forearm message says where its angles are counted from', () => {
    expect(authored('forearmL: { externalRotation: 5 }')[0]?.message).toBe(
      'left forearm ("forearmL"): supination of 5° is outside the range of a trained body, 170° pronation to 0° supination. Counted from the palm facing forward: 90° is thumb forward, 170° is full pronation.',
    );
    expect(authored('forearmL: 160')[0]?.message).not.toContain('Counted from');
  });

  test('an ankle bends, a foot turns and tips', () => {
    expect(authored('footL: { flex: 60 }')[0]?.message).toContain('left ankle ("footL"): dorsiflexion');
    expect(authored('footR: { abduct: 25 }')[0]?.message).toContain('right foot ("footR"): abduction');
    expect(authored('footR: { twist: 20 }')[0]?.message).toContain('right foot ("footR"): eversion');
  });

  test('inside is silent, outside is a warning, far outside is an error - on both ends', () => {
    expect(severities('thighL: { twist: 75 }')).toEqual([]);
    expect(severities('thighL: { twist: 76 }')).toEqual(['warning']);
    expect(severities('thighL: { twist: 85 }')).toEqual(['warning']);
    expect(severities('thighL: { twist: 86 }')).toEqual(['error']);
    expect(severities('thighL: { twist: -65 }')).toEqual([]);
    expect(severities('thighL: { twist: -75 }')).toEqual(['warning']);
    expect(severities('thighL: { twist: -76 }')).toEqual(['error']);
  });

  test.each([
    [0, 23, -10], [5, 23, -10], [17.5, 34, -20], [30, 45, -30], [150, 45, -30],
  ])('a knee bent by %s turns to %s and to %s, and not a degree further', (flex, out, inward) => {
    const at = (twist: number): string[] => severities(`shinL: { flex: ${flex}, twist: ${twist} }`);
    expect([out, inward].map(at)).toEqual([[], []]);
    expect([out + 1, inward - 1].map(at)).toEqual([['warning'], ['warning']]);
  });

  test('a straight knee that is turned as far as a bent one goes is an error, and the message says that the bend is what lacks', () => {
    expect(authored('shinL: { twist: 45 }')).toEqual([{
      severity: 'error',
      message: 'left knee ("shinL"): external rotation of 45° is far outside the 23° a trained body has while the joint is so little bent. ' +
        'A joint that is bent turns further, up to 30° internal rotation to 45° external rotation.',
    }]);
  });

  test('each channel is checked by itself, by all of its names', () => {
    expect(severities('upperArmL: { extend: 85, adduct: 60, internalRotation: 80 }')).toEqual(['warning', 'error']);
  });

  test('a movement the joint does not have is an error, however small', () => {
    expect(authored('shinL: { flex: 30, abduct: 5 }')).toEqual([
      {
        severity: 'error',
        message:
          'left knee ("shinL"): "abduct" is 5°, but this joint cannot move that way. It has flexion / extension and external rotation / internal rotation.',
      },
    ]);
    expect(severities('forearmR: { adduct: 5 }')).toEqual(['error']);
    expect(severities('shinL: { flex: 30, abduct: 0 }')).toEqual([]);
  });
});

describe('validatePose - knees and elbows of aimed bones', () => {
  const shinAt = (elevation: number): ReturnType<typeof jointIssues> =>
    jointIssues(
      `figure:\n  aim:\n    thighL: { azimuth: 0, elevation: -90 }\n    shinL: { azimuth: 0, elevation: ${elevation} }\n`,
    );

  test('a knee that bends the wrong way is measured, although nobody wrote its angle', () => {
    expect(shinAt(-40)).toEqual([
      {
        severity: 'error',
        message: 'left knee ("shinL"): extension of 50° is far outside the range of a trained body, 8° extension to 160° flexion.',
      },
    ]);
  });

  test('the same rule as for authored angles: slack, warning, error', () => {
    expect([-82, -75, -71].map((elevation) => shinAt(elevation).map((i) => i.severity))).toEqual([
      [],
      ['warning'],
      ['error'],
    ]);
  });
});

describe('validatePose - ground contact', () => {
  test('a figure floating above the ground is caught', () => {
    expect(codes('figure:\n  grounded: false\n  root:\n    position: [0, 0.9, 0]\n')).toContain('no-ground-contact');
  });

  test('a figure sunk through the ground is caught', () => {
    expect(codes('figure:\n  grounded: false\n  root:\n    position: [0, -0.2, 0]\n')).toContain('below-ground');
  });

  test('a grounded standing figure passes both checks', () => {
    const clean = codes('figure:\n  grounded: true\n');
    expect(clean).not.toContain('below-ground');
    expect(clean).not.toContain('no-ground-contact');
  });
});

describe('validatePose - declared contact points', () => {
  test('accepts a pose whose declared contact points really are on the floor', () => {
    expect(codes('contact: [toeL, toeR]\n')).toEqual([]);
  });

  test('catches a limb that was meant to reach the floor but does not', () => {
    // The classic authoring mistake: the hands were supposed to be on the mat;
    // they are nowhere near it.
    const issues = validatePose(pose('contact: [handTipL, handTipR]\nfigure:\n  root:\n    pitch: 20\n'));
    expect(issues.map((i) => i.code)).toContain('contact-off-ground');
    expect(issues.find((i) => i.code === 'contact-off-ground')?.message).toContain('handTipL');
  });

  test('looks at the body and not at its joints: arms beside a body on its back are in the air until they are lowered', () => {
    const arms = (flex: number): string[] => codes(`contact: [hipCenter, handTipL, handTipR]
figure: { root: { pitch: -90 }, joints: { upperArmL: ${flex}, upperArmR: ${flex} } }
`);
    expect(arms(0)).toEqual(['contact-off-ground', 'contact-off-ground']);
    expect(arms(-7)).toEqual([]);
  });

  test('allows a figure twice as large twice the distance', () => {
    // At scale 1 the calf of a figure flat on its back is 0.011 above the floor, which counts as on it.
    const lying = (scale: number): string => `contact: [hipJointL, hipJointR, chest]\nfigure: { root: { pitch: -90, scale: ${scale} } }\n`;
    expect(codes(lying(1))).toEqual([]);
    expect(codes(lying(2))).toEqual([]);
  });
});
