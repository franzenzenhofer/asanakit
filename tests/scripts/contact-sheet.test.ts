import { describe, expect, test } from 'vitest';
import {
  contactSheet,
  FRONT_VIEW,
  OWN_VIEW,
  poseBlock,
  REAL_VIEW,
  SIDE_COLOURS,
} from '../../scripts/contact-sheet.js';
import { parsePose } from '../../src/model/index.js';
import { STYLES } from '../../src/render/styles.js';

const POSE = parsePose(
  'asanakit: 2\nid: test-pose\nname: Test\ndiscipline: yoga\ncamera: side\n',
  'test-pose.pose.yaml',
);
const SIZE = { width: 300, height: 250 };

const sheetOf = (view: typeof FRONT_VIEW): string =>
  contactSheet({ title: 'Test sheet', columns: 1, cell: SIZE, blocks: [poseBlock(POSE, [view], SIZE)] });

const boneFill = (svg: string, bone: string): string | undefined =>
  new RegExp(`<path data-bone="${bone}"[^>]* fill="([^"]+)"`).exec(svg)?.[1];

describe('contact sheets', () => {
  test('the left side is blue, the right side is red and the spine keeps its ink', () => {
    const svg = sheetOf(FRONT_VIEW);
    expect(boneFill(svg, 'thighL')).toBe(SIDE_COLOURS.left);
    expect(boneFill(svg, 'thighR')).toBe(SIDE_COLOURS.right);
    expect(boneFill(svg, 'spine')).toBe(STYLES.stick.figure.stroke);
  });

  test('the real view keeps the colours of the default figure', () => {
    const svg = sheetOf(REAL_VIEW);
    expect(boneFill(svg, 'thighL')).toBe(STYLES.stick.figure.strokeLeft);
    expect(boneFill(svg, 'thighR')).toBe(STYLES.stick.figure.stroke);
  });

  test('every figure says which pose and which camera it shows', () => {
    const svg = sheetOf(OWN_VIEW);
    expect(svg).toContain('>test-pose</text>');
    expect(svg).toContain('>own camera: side</text>');
  });

  test('no text is smaller than 16 px', () => {
    const sizes = [...sheetOf(OWN_VIEW).matchAll(/font-size="([\d.]+)"/g)].map((m) => Number(m[1]));
    expect(sizes.length).toBeGreaterThan(0);
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(16);
  });
});
