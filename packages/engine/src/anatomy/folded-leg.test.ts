import { describe, expect, test } from 'vitest';
import { parsePose } from '../format/index.js';
import type { Issue } from './issue.js';
import { MOST_TURNED_OUT, ROM } from './rom.js';
import { validatePose } from './validate.js';

const ofJoints = (figure: string): string[] =>
  validatePose(parsePose(`asanakit: 4\nkind: pose\nid: t\nname: T\nshows: left\nfigure:\n${figure}`, 't.pose.yaml'))
    .flatMap((issue: Issue) => ('bone' in issue ? [`${issue.code} ${issue.bone} ${issue.channel} ${Math.round(issue.measured)} ${issue.severity}`] : []));

const written = (twist: number, knee: number, flex = 90): string =>
  `  joints:\n    thighL: { flex: ${flex}, twist: ${twist} }\n    shinL: ${knee}\n`;

describe('a folded leg that is turned out', () => {
  test('is a warning up to where knee and ankle can help the hip, however the pose is named', () => {
    expect(ofJoints(written(75, 130))).toEqual([]);
    expect(ofJoints(written(80, 130))).toEqual(['leg-turned-out thighL twist 80 warning']);
    expect(ofJoints(written(MOST_TURNED_OUT, 130))).toEqual(['leg-turned-out thighL twist 115 warning']);
  });

  test('is an error beyond that, at the hip', () => {
    expect(ofJoints(written(116, 130))).toEqual(['joint-range thighL twist 116 error']);
  });

  test('has to be folded: a knee that is nearly straight has nothing to give', () => {
    expect(ofJoints(written(100, 90))).toEqual(['leg-turned-out thighL twist 100 warning']);
    expect(ofJoints(written(100, 80))).toEqual(['joint-range thighL twist 100 error']);
    expect(ofJoints(written(100, 0))).toEqual(['joint-range thighL twist 100 error']);
  });

  test('is judged alike whether angles or directions say it', () => {
    // The thigh level to the front, the shin level across the body: turned out by 90 and folded by 90.
    const aimed = '  aim:\n    thighL: { azimuth: 0, elevation: 0 }\n    shinL: { azimuth: -90, elevation: 0 }\n    footL: { azimuth: 0, elevation: 0 }\n';
    expect(ofJoints(aimed)).toEqual(['leg-turned-out thighL twist 90 warning']);
  });

  test('says nothing about a leg turned in, which no source gives more than the hip has', () => {
    expect(ofJoints(written(-80, 130))).toEqual(['joint-range thighL twist -80 error']);
  });

  test('goes further than the hip alone, but not further than hip and knee together', () => {
    const { hip, knee } = { hip: ROM.thighL.twist?.max ?? 0, knee: ROM.shinL.twist?.max ?? 0 };
    expect(MOST_TURNED_OUT).toBeGreaterThan(hip);
    expect(MOST_TURNED_OUT).toBeLessThanOrEqual(hip + knee);
  });
});
