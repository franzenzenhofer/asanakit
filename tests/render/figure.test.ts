/**
 * The limbs of a figure hold together. Everything is measured in the finished picture: which way
 * the renderer builds a limb is its own business.
 */
import { PNG } from 'pngjs';
import { describe, expect, test } from 'vitest';
import { bundledLibrary, renderPng } from '@franzenzenhofer/asanakit';
import {
  type BoneId,
  type CameraInput,
  renderSvg,
  type RenderOptions,
  STYLE_IDS,
  STYLES,
} from '@franzenzenhofer/asanakit-engine';

type Point = readonly [number, number];

const library = bundledLibrary();
const SIZE = 1000;

const draw = (id: string, options: RenderOptions): string => {
  const pose = library.poses.get(id);
  if (pose === undefined) throw new Error(`The bundled library has no pose "${id}"`);
  return renderSvg(pose, { ...options, width: SIZE, height: SIZE });
};

/** Every bone with the points of its path: the outline of a pen mark, or the two ends of a ruled line. */
const bonePaths = (svg: string): ReadonlyMap<string, readonly Point[]> =>
  new Map(
    [...svg.matchAll(/<path data-bone="(\w+)"[^>]* d="([^"]+)"/g)].map(([, bone = '', d = '']) => [
      bone,
      [...d.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map((m): Point => [Number(m[1]), Number(m[2])]),
    ]),
  );

/** The same figure under a ruler: there each bone is its two bare ends, so this says where the joints are. */
const drawRuled = (id: string, options: RenderOptions): string => draw(id, { ...options, styleOverride: { hand: 0 } });

const pathOf = (paths: ReadonlyMap<string, readonly Point[]>, bone: string): readonly Point[] => {
  const points = paths.get(bone);
  if (points === undefined || points.length < 2) throw new Error(`Nothing is drawn for ${bone}`);
  return points;
};

const lineOf = (paths: ReadonlyMap<string, readonly Point[]>, bone: string): readonly [Point, Point] => {
  const [start, end] = pathOf(paths, bone) as [Point, Point];
  return [start, end];
};

/** Whether ink lies on a point: the outline winds around it (the fill rule of SVG, nonzero). */
const isInked = (outline: readonly Point[], [x, y]: Point): boolean => {
  const winding = outline.reduce((sum, [ax, ay], i) => {
    const [bx, by] = outline[(i + 1) % outline.length] as Point;
    if (ay <= y === by <= y) return sum;
    const crossing = ax + ((y - ay) / (by - ay)) * (bx - ax);
    return crossing > x ? sum + (by > ay ? 1 : -1) : sum;
  }, 0);
  return winding !== 0;
};

const around = ([x, y]: Point, radius: number): Point[] =>
  Array.from({ length: 12 }, (_, i): Point => {
    const angle = (i / 12) * 2 * Math.PI;
    return [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius];
  });

const distanceToLine = ([x, y]: Point, [[ax, ay], [bx, by]]: readonly [Point, Point]): number => {
  const [dx, dy] = [bx - ax, by - ay];
  const along = ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1);
  const t = Math.min(1, Math.max(0, along));
  return Math.hypot(x - ax - dx * t, y - ay - dy * t);
};

const CHAINS: readonly (readonly BoneId[])[] = [
  ['pelvis', 'spine', 'thorax', 'neck'],
  ['clavicleL', 'upperArmL', 'forearmL', 'handL'],
  ['clavicleR', 'upperArmR', 'forearmR', 'handR'],
  ['hipL', 'thighL', 'shinL', 'footL'],
  ['hipR', 'thighR', 'shinR', 'footR'],
];
const JOINTS = CHAINS.flatMap((chain) => chain.slice(1).map((bone, i) => [chain[i] as BoneId, bone] as const));

/** Straight, folded, sharply bent, twisted, arched. */
const POSES = ['tadasana', 'balasana', 'bakasana', 'marichyasana-c', 'urdhva-dhanurasana', 'padmasana'];
const CAMERAS: readonly CameraInput[] = ['front', 'side', 'back', 'top', { azimuth: 40, elevation: 25 }];

/** The width of the pen in a figure under a ruler, where every bone carries it as an attribute. */
const penWidth = (svg: string): number => {
  const width = /<path data-bone="[^>]* stroke-width="([\d.]+)"/.exec(svg)?.[1];
  if (width === undefined) throw new Error('No ruled bone in the picture');
  return Number(width);
};

/** Far inside a pen mark, whose half width is about 0.3 of the width a style asks for. */
const OVERLAP = 0.15;

describe.each(STYLE_IDS)('the limbs in style %s', (style) => {
  const isPen = STYLES[style].hand > 0;

  test.each(POSES)('the bones of %s meet at every joint, from five cameras', (id) => {
    for (const camera of CAMERAS) {
      const drawn = bonePaths(draw(id, { style, camera }));
      const ruledSvg = drawRuled(id, { style, camera });
      const ruled = bonePaths(ruledSvg);
      const radius = penWidth(ruledSvg) * OVERLAP;
      const apart = JOINTS.filter(([upper, lower]) => {
        const joint = lineOf(ruled, lower)[0];
        if (!isPen) return String(lineOf(drawn, upper)[1]) !== String(lineOf(drawn, lower)[0]);
        const outlines = [pathOf(drawn, upper), pathOf(drawn, lower)];
        return !outlines.every((outline) => [joint, ...around(joint, radius)].every((p) => isInked(outline, p)));
      });
      expect(apart.map((bones) => bones.join('-')), `${id} from ${JSON.stringify(camera)}`).toEqual([]);
    }
  });

  test.each(POSES)('no mark of %s runs past its bone: a sharp bend has no spike', (id) => {
    for (const camera of CAMERAS) {
      const drawn = bonePaths(draw(id, { style, camera }));
      const ruledSvg = drawRuled(id, { style, camera });
      const ruled = bonePaths(ruledSvg);
      for (const bone of CHAINS.flat()) {
        const line = lineOf(ruled, bone);
        const furthest = Math.max(...pathOf(drawn, bone).map((point) => distanceToLine(point, line)));
        expect(furthest / penWidth(ruledSvg), `${bone} of ${id}`).toBeLessThan(0.75);
      }
    }
  });
});

const middle = ([[ax, ay], [bx, by]]: readonly [Point, Point]): Point => [(ax + bx) / 2, (ay + by) / 2];

describe('a pale limb has one tone: where its bones overlap there is no darker dot', () => {
  // From the front the raised arms are behind the trunk, and so far off it that nothing else is near them.
  const RAISED = { id: 'urdhva-hastasana', camera: 'front' } as const;

  test.each(STYLE_IDS)('%s', (style) => {
    const options = { style, camera: RAISED.camera, muscles: false };
    const ruled = bonePaths(drawRuled(RAISED.id, options));
    const picture = PNG.sync.read(renderPng(draw(RAISED.id, options)));
    const colourAt = ([x, y]: Point): string => {
      const at = (Math.round(y) * picture.width + Math.round(x)) * 4;
      return [...picture.data.subarray(at, at + 3)].join(',');
    };
    for (const side of ['L', 'R']) {
      const limb = colourAt(middle(lineOf(ruled, `forearm${side}`)));
      const token = STYLES[style].figure[side === 'L' ? 'strokeLeft' : 'stroke'];
      const full = [1, 3, 5].map((i) => parseInt(token.slice(i, i + 2), 16)).join(',');
      expect(limb, 'the arm is pale').not.toBe(full);
      expect(colourAt(lineOf(ruled, `forearm${side}`)[0]), `elbow ${side}`).toBe(limb);
      expect(colourAt(lineOf(ruled, `hand${side}`)[0]), `wrist ${side}`).toBe(limb);
    }
  });
});

test.each(STYLE_IDS.filter((style) => STYLES[style].hand > 0))('no bone stands out of the head in style %s', (style) => {
  const svg = draw('tadasana', { style, camera: 'front' });
  const rim = / data-part="head-rim" d="([^"]+)"/.exec(svg)?.[1];
  if (rim === undefined) throw new Error('No outline of the head');
  const crown = Math.min(...[...rim.matchAll(/,(-?[\d.]+)/g)].map((m) => Number(m[1])));
  expect(Math.min(...pathOf(bonePaths(svg), 'head').map(([, y]) => y))).toBeGreaterThan(crown);
});
