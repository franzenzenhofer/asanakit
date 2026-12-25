import { describe, expect, test } from 'vitest';
import { parsePose } from '../format/index.js';
import { renderSvg } from './index.js';

const POSE = parsePose('asanakit: 3\nkind: pose\nid: t\nname: T\n', 't.pose.yaml');

const at = (azimuth: number): string => renderSvg(POSE, { camera: { azimuth, elevation: 0 } });

/** How much of the skull the occiput shade covers, as the polygon's area on the unit circle. */
const shadeArea = (svg: string): number => {
  const path = /data-part="occiput" d="M ([^"]+)"/.exec(svg);
  if (path === null) return 0;
  const pts = (path[1] ?? '')
    .replace(/ Z$/, '')
    .split(' L ')
    .map((p) => p.trim().split(/\s+/).map(Number) as [number, number]);
  // Shoelace, in the unit-circle space the path is authored in (pi = the whole skull).
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i] as [number, number];
    const b = pts[(i + 1) % pts.length] as [number, number];
    sum += a[0] * b[1] - b[0] * a[1];
  }
  return Math.abs(sum) / 2 / Math.PI;
};


describe('the head looks somewhere, and the drawing says where', () => {
  test('facing the camera: no shade at all - you are looking at the face', () => {
    expect(shadeArea(at(0))).toBeLessThan(0.02);
  });

  test('facing away: the whole skull is shaded', () => {
    expect(shadeArea(at(180))).toBeGreaterThan(0.97);
  });

  test('in profile: exactly half the skull is shaded', () => {
    expect(shadeArea(at(90))).toBeCloseTo(0.5, 1);
  });

  test('the shade grows monotonically as the head turns away - a moon phase', () => {
    const areas = [0, 45, 90, 135, 180].map((a) => shadeArea(at(a)));
    for (let i = 1; i < areas.length; i++) {
      expect(areas[i] as number).toBeGreaterThan(areas[i - 1] as number);
    }
  });

  test('the two profiles are mirror images: the shade swaps sides', () => {
    expect(shadeArea(at(90))).toBeCloseTo(shadeArea(at(-90)), 3);
  });

  test('a turned head turns the shade with it, not the camera', () => {
    // Camera dead ahead, but the figure looks over its own left shoulder.
    const turned = parsePose(
      'asanakit: 3\nkind: pose\nid: t\nname: T\nfigure:\n  joints:\n    head: { twist: 70 }\n',
      't.pose.yaml',
    );
    expect(shadeArea(renderSvg(turned, { camera: 'front' }))).toBeGreaterThan(shadeArea(at(0)));
  });
});
