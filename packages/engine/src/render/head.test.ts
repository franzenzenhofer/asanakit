import { describe, expect, test } from 'vitest';
import { HEAD_RADII } from '../core/body.js';
import type { CameraInput } from '../core/camera.js';
import { BONE_IDS } from '../core/types.js';
import { len3, sub3 } from '../core/vec3.js';
import { parsePose, STYLE_IDS } from '../format/index.js';
import { solvePose } from '../solve.js';
import { projectLandmarks, renderSvg } from './index.js';
import { STYLES } from './styles.js';

const POSE = parsePose('asanakit: 4\nkind: pose\nid: t\nname: T\n', 't.pose.yaml');

const from = (camera: CameraInput): string => renderSvg(POSE, { camera });
const at = (azimuth: number): string => from({ azimuth, elevation: 0 });

type Point = readonly [number, number];

const pointsOf = (svg: string, part: string): Point[] | null => {
  const path = new RegExp(`data-part="${part}" d="([^"]+)"`).exec(svg)?.[1];
  return path === undefined
    ? null
    : [...path.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map((m): Point => [Number(m[1]), Number(m[2])]);
};

const headOf = (svg: string): Point[] => {
  const points = pointsOf(svg, 'head');
  if (points === null) throw new Error('No head in the picture');
  return points;
};

const extent = (points: readonly Point[], axis: 0 | 1): number => {
  const values = points.map((point) => point[axis]);
  return Math.max(...values) - Math.min(...values);
};

const middle = (points: readonly Point[], axis: 0 | 1): number => {
  const values = points.map((point) => point[axis]);
  return (Math.max(...values) + Math.min(...values)) / 2;
};

/** How much of the head the shade covers. The outline of an upright head is an ellipse as wide and high as its points. */
const shadeShare = (svg: string): number => {
  const shade = pointsOf(svg, 'occiput');
  if (shade === null) return 0;
  // Shoelace formula.
  const twice = shade.reduce((sum, [x, y], i) => {
    const [nextX, nextY] = shade[(i + 1) % shade.length] ?? [x, y];
    return sum + x * nextY - nextX * y;
  }, 0);
  const head = headOf(svg);
  return Math.abs(twice) / 2 / ((Math.PI / 4) * extent(head, 0) * extent(head, 1));
};

describe('the head looks somewhere, and the drawing says where', () => {
  test('facing the camera: no shade at all - you are looking at the face', () => {
    expect(shadeShare(at(0))).toBe(0);
  });

  test('facing away: the whole head is shaded', () => {
    expect(shadeShare(at(180))).toBeGreaterThan(0.97);
  });

  test('in profile and from straight above: exactly half the head is shaded', () => {
    for (const svg of [at(90), at(-90), from('top')]) expect(shadeShare(svg)).toBeCloseTo(0.5, 2);
  });

  test('the shade grows monotonically as the head turns away - a moon phase', () => {
    const shares = [0, 45, 90, 135, 180].map((a) => shadeShare(at(a)));
    for (let i = 1; i < shares.length; i++) {
      expect(shares[i] as number).toBeGreaterThan(shares[i - 1] as number);
    }
  });

  test('the shade is on the side away from the face', () => {
    const offset = (camera: CameraInput, axis: 0 | 1): number => {
      const svg = from(camera);
      return middle(pointsOf(svg, 'occiput') ?? [], axis) - middle(headOf(svg), axis);
    };
    // Seen from its right the figure looks to the right of the picture, seen from its left to the left.
    expect(offset('right', 0)).toBeLessThan(-1);
    expect(offset('left', 0)).toBeGreaterThan(1);
    // Seen from above it looks down the picture.
    expect(offset('top', 1)).toBeLessThan(-1);
  });

  test('a turned head turns the shade with it, not the camera', () => {
    // Camera dead ahead, but the figure looks over its own left shoulder.
    const turned = parsePose(
      'asanakit: 4\nkind: pose\nid: t\nname: T\nfigure:\n  joints:\n    head: { twist: 70 }\n',
      't.pose.yaml',
    );
    expect(shadeShare(renderSvg(turned, { camera: 'front' }))).toBeGreaterThan(0.2);
  });
});

describe('the head is a body in space, seen by the camera', () => {
  /** Picture units per unit of space, measured between two landmarks that are as far apart in the picture as in space. */
  const unit = (camera: CameraInput, a: 'shoulderL' | 'hipCenter', b: 'shoulderR' | 'headTop'): number => {
    const [marks, { landmarks }] = [projectLandmarks(POSE, { camera }), solvePose(POSE)];
    return Math.hypot(marks[a].x - marks[b].x, marks[a].y - marks[b].y) / len3(sub3(landmarks[a], landmarks[b]));
  };

  test.each([
    { name: 'the front', camera: 'front', ends: ['hipCenter', 'headTop'], wide: HEAD_RADII.side, high: HEAD_RADII.up },
    { name: 'the side', camera: { azimuth: -90 }, ends: ['hipCenter', 'headTop'], wide: HEAD_RADII.front, high: HEAD_RADII.up },
    { name: 'straight above', camera: 'top', ends: ['shoulderL', 'shoulderR'], wide: HEAD_RADII.side, high: HEAD_RADII.front },
  ] as const)('from $name it is $wide by $high', ({ camera, ends, wide, high }) => {
    const head = headOf(from(camera));
    const scale = unit(camera, ends[0], ends[1]);
    expect(extent(head, 0) / 2 / scale).toBeCloseTo(wide, 4);
    expect(extent(head, 1) / 2 / scale).toBeCloseTo(high, 4);
  });
});

describe('the marks of a head', () => {
  test.each(STYLE_IDS)('no line runs through it in style %s, and every bone can be found by its name', (style) => {
    const svg = renderSvg(POSE, { style });
    expect(svg).not.toContain('<path data-bone="head"');
    // In a style with a body one shape stands for all bones of the trunk.
    const trunk = STYLES[style].figure.body === 'line' ? [] : ['pelvis', 'spine', 'thorax', 'neck', 'clavicleL', 'clavicleR', 'hipL', 'hipR'];
    const alone = BONE_IDS.filter((id) => !trunk.includes(id));
    expect([...new Set([...svg.matchAll(/ data-bone="(\w+)"/g)].map((m) => m[1]))].sort()).toEqual([...alone].sort());
  });

  test('its outline is what a finger can tap', () => {
    expect(from('front')).toMatch(/<g data-bone="head"[^>]*>\s*<path data-part="head"/);
  });
});
