import { describe, expect, test } from 'vitest';
import { parsePose } from '../format/index.js';
import { isSymmetric } from './symmetry.js';

const symmetric = (figure: string): boolean =>
  isSymmetric(parsePose(`asanakit: 4\nkind: pose\nid: x\nname: X\nfigure: { ${figure} }\n`));

describe('isSymmetric', () => {
  test.each([
    ['a standing figure', ''],
    ['both legs the same', 'joints: { thighL: { flex: 40, abduct: 20 }, thighR: { flex: 40, abduct: 20 } }'],
    ['both palms turned back', 'joints: { forearmL: { twist: -90 }, forearmR: { twist: -90 } }'],
    ['both hands told only where to point', 'aim: { handL: { azimuth: 70, elevation: 10 }, handR: { azimuth: -70, elevation: 10 } }'],
    ['a fold', 'root: { pitch: 80 }'],
    ['a figure turned in the room', 'root: { yaw: 30 }'],
    ['a figure beside the middle of the room', 'root: { position: [0.4, 0, 0.2] }'],
    ['a figure that floats', 'grounded: false, root: { position: [0, 2, 0] }'],
    ['a trace of a degree', 'joints: { thighL: 0.00001 }'],
  ])('%s is symmetric', (_name, figure) => expect(symmetric(figure)).toBe(true));

  test.each([
    ['one knee up', 'joints: { thighL: 90 }'],
    ['a trunk that leans', 'joints: { spine: { abduct: 10 } }'],
    ['a trunk that turns', 'joints: { thorax: { twist: 10 } }'],
    ['one palm turned back', 'joints: { forearmL: { twist: -90 } }'],
    ['one foot turned out', 'joints: { thighR: { twist: 40 } }'],
    ['one sole tipped inward', 'joints: { footL: { twist: -20 } }'],
    ['a head that looks aside', 'joints: { head: { twist: 30 } }'],
    ['a body lying on its side', 'root: { roll: 90 }'],
    ['a thousandth of a degree', 'joints: { thighL: 0.001 }'],
  ])('%s is not', (_name, figure) => expect(symmetric(figure)).toBe(false));
});
