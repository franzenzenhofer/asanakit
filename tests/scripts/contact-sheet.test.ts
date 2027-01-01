import { describe, expect, test } from 'vitest';
import {
  aroundBlock,
  contactSheet,
  FRONT_VIEW,
  OWN_VIEW,
  poseBlock,
  REAL_VIEW,
  SIDE_COLOURS,
} from '../../scripts/contact-sheet.js';
import { parsePose, STYLES } from '@franzenzenhofer/asanakit-engine';

const POSE = parsePose(
  'asanakit: 4\nkind: pose\nid: test-pose\nname: Test\ncamera: side\n',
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

  test('a pose from all around is four views in the style that the heading names', () => {
    const { heading, cells } = aroundBlock(POSE, 'anatomy', SIZE);
    expect(heading).toBe('test-pose, Anatomy');
    expect(cells.map(({ caption }) => caption)).toEqual(['front', 'side', 'three-quarter', 'back']);
    expect(new Set(cells.map(({ figure }) => figure)).size).toBe(4);
  });
});
