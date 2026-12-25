import { describe, expect, test } from 'vitest';
import { LANDMARK_IDS, mirrorId } from '../core/types.js';
import { solvePose } from '../solve.js';
import { mirrorPose, parseAuthoredPose, parsePose } from './index.js';

const pose = (body: string): string => `asanakit: 3\nkind: pose\nid: x\nname: X\n${body}`;

/** Every form a joint value has, on the trunk and on a limb, and all that a root can say. */
const EVERYTHING = pose(`shows: left
figure:
  root: { yaw: 20, pitch: 5, roll: 8, position: [0.1, 0.2, 0.3] }
  joints:
    pelvis: 12
    spine: { flex: 10, abduct: 15, twist: 5 }
    thorax: { extend: 4, adduct: 7, internalRotation: 9 }
    neck: { externalRotation: 30 }
    forearmL: { flex: 90, twist: -40 }
    thighR: { abduct: 25, externalRotation: 10 }
  world:
    head: { azimuth: 50, elevation: 60, twist: 20 }
    upperArmL: { azimuth: 30, elevation: -20, twist: 10 }
    shinL: { elevation: -80 }
`);

describe('mirrorPose', () => {
  test('writes the other side as a normal document', () => {
    expect(mirrorPose(parseAuthoredPose(EVERYTHING))).toEqual(parseAuthoredPose(pose(`shows: right
figure:
  root: { yaw: -20, pitch: 5, roll: -8, position: [-0.1, 0.2, 0.3] }
  joints:
    pelvis: 12
    spine: { flex: 10, abduct: -15, twist: -5 }
    thorax: { extend: 4, adduct: -7, internalRotation: -9 }
    neck: { externalRotation: -30 }
    forearmR: { flex: 90, twist: -40 }
    thighL: { abduct: 25, externalRotation: 10 }
  world:
    head: { azimuth: -50, elevation: 60, twist: -20 }
    upperArmR: { azimuth: -30, elevation: -20, twist: -10 }
    shinR: { elevation: -80 }
`)));
  });

  test('solves to the mirror image: names swapped, x negated', () => {
    const [authored, mirrored] = [parsePose(EVERYTHING), mirrorPose(parsePose(EVERYTHING))].map((each) => solvePose(each).landmarks);
    for (const id of LANDMARK_IDS) {
      const [x, y, z] = authored?.[id] ?? [NaN, NaN, NaN];
      [-x, y, z].forEach((value, axis) => expect(mirrored?.[mirrorId(id)][axis], id).toBeCloseTo(value, 12));
    }
  });

  test('twice gives the same document, with every default filled in or none', () => {
    for (const document of [parsePose(EVERYTHING), parseAuthoredPose(EVERYTHING), parseAuthoredPose(pose(''))]) {
      expect(mirrorPose(mirrorPose(document))).toEqual(document);
    }
  });

  test('writes no negative zero', () => {
    const { figure } = mirrorPose(parsePose(pose('figure: { joints: { spine: { twist: 0 } }, world: { head: {} } }\n')));
    expect(figure.root).toEqual({ yaw: 0, pitch: 0, roll: 0, position: [0, 0, 0], scale: 1 });
    expect([figure.joints.spine, figure.world.head]).toEqual([{ twist: 0 }, { azimuth: 0, elevation: 0 }]);
  });

  test('leaves the keys of other programs alone, also one that ends like a left bone', () => {
    const text = (figure: unknown): string => pose(`figure: ${JSON.stringify(figure)}\n`);
    expect(mirrorPose(parseAuthoredPose(text({ joints: { 'x-toolL': 5, thighL: 40, spine: { twist: 5, 'x-twist': 5 } } }))))
      .toEqual(parseAuthoredPose(text({ joints: { 'x-toolL': 5, thighR: 40, spine: { twist: -5, 'x-twist': 5 } } })));
  });
});

test('a file with the flag `mirror` fails as an unknown key', () => {
  expect(() => parsePose(pose('figure:\n  mirror: true\n'), 'old.pose.yaml'))
    .toThrow('figure.mirror (line 6): the format has no such key');
});
