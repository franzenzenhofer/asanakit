import { describe, expect, it } from 'vitest';
import { solvePose } from '../solve.js';
import {
  completePose, completeSheet, contentHash, parsePose, parseSheet, serializePose, type PoseSpec, type PoseSpecInput, type SheetSpecInput,
} from './index.js';

/* A pose means the numbers a file can hold, so the pose in hand, its file, its hash and its picture always agree. */

/** Rounded, the arm points exactly into a direction where its roll breaks: section 4.2 of the spec. */
const BESIDE_THE_BREAK: PoseSpecInput = {
  asanakit: 3, kind: 'pose', id: 'edge', name: 'Edge',
  figure: { grounded: false, joints: { forearmL: 90 }, aim: { upperArmL: { azimuth: 120, elevation: 0.0000004 } } },
  camera: { azimuth: 10.00000049 }, props: [{ type: 'mat', at: [0.12345678, -0.0000001] }],
};

describe('a number with more digits than a file keeps', () => {
  it('is rounded by reading, so writing a pose moves nothing', () => {
    for (const pose of [completePose(BESIDE_THE_BREAK), parsePose(JSON.stringify(BESIDE_THE_BREAK))]) {
      const again = parsePose(serializePose(pose));
      expect(solvePose(again)).toEqual(solvePose(pose));
      expect(pose).toEqual(again);
    }
  });

  it('is rounded in a sheet too, and in the poses it carries', async () => {
    const sheet: SheetSpecInput = {
      asanakit: 3, kind: 'sheet', id: 's', name: 'S', poses: [BESIDE_THE_BREAK], sections: [{ name: 'A', steps: [{ pose: 'edge', camera: { azimuth: 1.23456789 } }] }],
    };
    for (const read of [completeSheet(sheet), parseSheet(JSON.stringify(sheet))]) {
      expect(read.poses[0]).toEqual(completePose(BESIDE_THE_BREAK));
      expect(read.sections[0]?.steps[0]?.camera).toMatchObject({ azimuth: 1.234568 });
      expect(await contentHash(read)).toBe(await contentHash(sheet));
    }
  });

  it('stays as it is under a key of another program', () => {
    const pose = { ...BESIDE_THE_BREAK, 'x-mine': { exact: [0.123456789] } };
    expect(completePose(pose)).toMatchObject({ 'x-mine': { exact: [0.123456789] } });
    expect(completePose(pose).props).toMatchObject([{ at: [0.123457, 0] }] satisfies Partial<PoseSpec['props'][number]>[]);
  });
});
