/** The common mistakes of docs/AUTHORING.md: each as a figure that has it and one that does not, both as small as they can be. */
import { type CameraInput, parsePose, type PoseSpec, type StyleId } from '@franzenzenhofer/asanakit-engine';

export interface Mistake {
  readonly name: string;
  readonly wrong: PoseSpec;
  readonly correct: PoseSpec;
  /** The views that show it. */
  readonly cameras: readonly CameraInput[];
  readonly style?: StyleId;
}

const figure = (name: string, text: string): PoseSpec => parsePose(`asanakit: 3\nkind: pose\nid: ${name}\nname: ${name}\n${text}`, name);

const SITTING_LEGS = `
    thighL: { elevation: 0 }
    thighR: { elevation: 0 }
    shinL: { elevation: 0 }
    shinR: { elevation: 0 }
    footL: { elevation: 75 }
    footR: { elevation: 75 }`;

const sitting = (name: string, arms: string): PoseSpec => figure(name, `
contact: [ hipJointL, hipJointR, ankleL, ankleR, handTipL, handTipR ]
props: [ { type: ground } ]
figure:
  aim:${SITTING_LEGS}
${arms}`);

const FLOATING: Mistake = {
  name: 'mistake-floating',
  wrong: sitting('wrong', '    upperArmL: { elevation: -90 }\n    upperArmR: { elevation: -90 }'),
  correct: sitting('correct', '    upperArmL: { azimuth: 160, elevation: -55 }\n    upperArmR: { azimuth: -160, elevation: -55 }'),
  cameras: ['side'],
};

const ROOT: Mistake = {
  name: 'mistake-root',
  wrong: figure('wrong', `
contact: [ toeL, toeR ]
props: [ { type: ground } ]
figure:
  root: { pitch: 100 }
  aim:
    thighL: { elevation: -90 }
    thighR: { elevation: -90 }`),
  correct: figure('correct', `
contact: [ toeL, toeR ]
props: [ { type: ground } ]
figure:
  aim:
    pelvis: { elevation: 0 }
    spine: { elevation: -20 }
    thorax: { elevation: -40 }
    neck: { elevation: -60 }
    head: { elevation: -70 }
    upperArmL: { elevation: -90 }
    upperArmR: { elevation: -90 }
    thighL: { elevation: -90 }
    thighR: { elevation: -90 }`),
  cameras: ['side'],
};

const tree = (name: string, shin: string): PoseSpec => figure(name, `
shows: right
contact: [ ankleL, toeL ]
figure:
  aim:
    thighR: { azimuth: -65, elevation: -45 }
${shin}`);

const KNEE: Mistake = {
  name: 'mistake-knee',
  wrong: tree('wrong', '  joints:\n    shinR: 130'),
  correct: tree('correct', '    shinR: { azimuth: 110, elevation: -5 }\n    footR: { azimuth: 90, elevation: -60 }'),
  cameras: ['front', 'side'],
};

const twisted = (name: string, trunk: string): PoseSpec => figure(name, `
shows: right
contact: [ hipJointL, hipJointR, ankleL, ankleR ]
expect:
  - { twist: -30 }
figure:
  aim:${SITTING_LEGS}
  joints:
    upperArmL: { abduct: 80 }
    upperArmR: { abduct: 80 }
${trunk}`);

const TWIST: Mistake = {
  name: 'mistake-twist',
  wrong: twisted('wrong', '    neck: { twist: -45 }\n    head: { twist: -25 }'),
  correct: twisted('correct', '    spine: { twist: -8 }\n    thorax: { twist: -34 }\n    neck: { twist: -30 }'),
  cameras: ['top'],
};

const onHandsAndKnees = (name: string, hands: string): PoseSpec => figure(name, `
contact: [ kneeL, kneeR, handTipL, handTipR ]
figure:
  aim:
    pelvis: { elevation: 13 }
    spine: { elevation: 13 }
    thorax: { elevation: 13 }
    neck: { elevation: 5 }
    head: { elevation: 0 }
    upperArmL: { elevation: -90 }
    upperArmR: { elevation: -90 }
    thighL: { elevation: -90 }
    thighR: { elevation: -90 }
    shinL: { azimuth: 180, elevation: 0 }
    shinR: { azimuth: 180, elevation: 0 }
    footL: { azimuth: 180, elevation: 0 }
    footR: { azimuth: 180, elevation: 0 }
${hands}`);

const PALMS: Mistake = {
  name: 'mistake-palms',
  wrong: onHandsAndKnees('wrong', '    handL: { elevation: 0 }\n    handR: { elevation: 0 }'),
  correct: onHandsAndKnees('correct', `    forearmL: { elevation: -90, twist: -170 }
    forearmR: { elevation: -90, twist: -170 }
  joints:
    handL: { extend: 88 }
    handR: { extend: 88 }`),
  cameras: ['front'],
  style: 'outline',
};

export const MISTAKES: readonly Mistake[] = [FLOATING, ROOT, KNEE, TWIST, PALMS];
