import { expect, test } from 'vitest';
import { DEFAULT_RIG } from './core/rig.js';
import { solveSkeleton } from './core/skeleton.js';
import { parsePose, resolveFigure } from './format/index.js';
import { solvePose } from './solve.js';

/** The bundled downward dog: bones given by directions, a mat, muscles and a camera of its own. */
const DOWNWARD_DOG = `asanakit: 3
kind: pose
id: adho-mukha-svanasana
name: Downward-Facing Dog
contact: [ toeL, toeR, handTipL, handTipR ]
figure:
  grounded: true
  root:
    pitch: 138
  aim:
    thighL: { azimuth: 180, elevation: -55 }
    thighR: { azimuth: 180, elevation: -55 }
    shinL: { azimuth: 180, elevation: -55 }
    shinR: { azimuth: 180, elevation: -55 }
    footL: { azimuth: 0, elevation: -20 }
    footR: { azimuth: 0, elevation: -20 }
    spine: { azimuth: 0, elevation: -48 }
    neck: { azimuth: 0, elevation: -48 }
    head: { azimuth: 0, elevation: -48 }
    upperArmL: { azimuth: 0, elevation: -50 }
    upperArmR: { azimuth: 0, elevation: -50 }
    forearmL: { azimuth: 0, elevation: -50 }
    forearmR: { azimuth: 0, elevation: -50 }
    handL: { azimuth: 0, elevation: -8 }
    handR: { azimuth: 0, elevation: -8 }
props:
  - type: mat
muscles:
  engaged: [ deltoid, triceps, quadriceps, serratus ]
  stretched: [ hamstrings, gastrocnemius, latissimus ]
camera: side
`;

test('solvePose returns the kinematic skeleton at once, not a promise', () => {
  const pose = parsePose(DOWNWARD_DOG);
  expect(solvePose(pose)).toEqual(solveSkeleton(resolveFigure(pose.figure), DEFAULT_RIG));
});
