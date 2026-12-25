import { expect, test } from 'vitest';
import { DEFAULT_RIG } from './core/rig.js';
import { solveSkeleton } from './core/skeleton.js';
import { parsePose, resolveFigure, type PoseSpec } from './format/index.js';
import { renderSvg } from './render/scene.js';
import { solvePose } from './solve.js';

/** The bundled downward dog: bones aimed in world directions, a mat, muscles and a camera of its own. */
const DOWNWARD_DOG = `asanakit: 3
kind: pose
id: adho-mukha-svanasana
name: Downward-Facing Dog
contact: [ toeL, toeR, handTipL, handTipR ]
figure:
  grounded: true
  root:
    pitch: 138
  world:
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

const readPose = (extra = ''): PoseSpec => parsePose(`${DOWNWARD_DOG}\n${extra}`);

test('solvePose returns the kinematic skeleton at once, not a promise', () => {
  const pose = readPose();
  expect(solvePose(pose)).toEqual(solveSkeleton(resolveFigure(pose.figure), DEFAULT_RIG));
});

test('the engine solves and draws a pose that asks for settling like any other', () => {
  const plain = readPose();
  const settling = readPose('physics: settle');
  expect(settling.physics).toBe('settle');
  expect(solvePose(settling)).toEqual(solvePose(plain));
  expect(renderSvg(settling)).toBe(renderSvg(plain));
});
