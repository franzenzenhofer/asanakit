/** The trunk with a shape, measured in the pictures of whole figures. */
import { PNG } from 'pngjs';
import { describe, expect, test } from 'vitest';
import { bundledLibrary, renderPng } from '@franzenzenhofer/asanakit';
import {
  type CameraInput,
  mirrorPose,
  parsePose,
  type PoseSpec,
  projectLandmarks,
  type RenderOptions,
  renderSvg,
} from '@franzenzenhofer/asanakit-engine';
import { nearbyIn, type Point } from './path-points.js';

const library = bundledLibrary();
const SIZE = 1000;

const bundled = (id: string): PoseSpec => {
  const pose = library.poses.get(id);
  if (pose === undefined) throw new Error(`The bundled library has no pose "${id}"`);
  return { ...pose, props: [], annotations: [] };
};
const standing = (joints = '{}'): PoseSpec =>
  parsePose(`asanakit: 4\nkind: pose\nid: t\nname: T\nfigure:\n  joints: ${joints}\n`, 't.pose.yaml');

/** The trunk as a whole, without the gaps where a limb runs in front of it (gaps.test.ts). */
const solid = (camera: CameraInput): RenderOptions =>
  ({ style: 'solid', camera, width: SIZE, height: SIZE, styleOverride: { figure: { occlusionGap: 0 } } });

const trunkPath = (pose: PoseSpec, options: RenderOptions): string => {
  const d = /<path data-part="torso" d="([^"]+)"/.exec(renderSvg(pose, options))?.[1];
  if (d === undefined) throw new Error(`The trunk of ${pose.id} is not drawn`);
  return d;
};

/** The pieces of the trunk as closed polygons with a point about every picture unit. */
const piecesOf = (d: string): Point[][] =>
  d.split('Z').filter(Boolean).map((piece) => {
    let at: Point = [0, 0];
    return [...piece.matchAll(/([MLQ])([^A-Z]+)/g)].flatMap(([, command, written = '']) => {
      const n = written.split(',').map(Number);
      const [from, to]: [Point, Point] = [at, [n.at(-2) as number, n.at(-1) as number]];
      at = to;
      if (command === 'M') return [];
      const control = command === 'Q' ? (n as unknown as Point) : ([(from[0] + to[0]) / 2, (from[1] + to[1]) / 2] as const);
      const steps = Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]));
      return Array.from({ length: steps }, (_, i): Point => {
        const t = (i + 1) / steps;
        const mix = (axis: 0 | 1): number => (1 - t) ** 2 * from[axis] + 2 * t * (1 - t) * control[axis] + t * t * to[axis];
        return [mix(0), mix(1)];
      });
    });
  });

/**
 * Whether a point lies more than `depth` inside a convex polygon that runs clockwise in the picture. The first side that
 * says no ends the search: every place of the outline is asked about every piece, which is millions of sides.
 */
const isInside = (polygon: readonly Point[], [x, y]: Point, depth: number): boolean =>
  polygon.every((a, i) => {
    const b = polygon[(i + 1) % polygon.length] as Point;
    const [acrossX, acrossY] = [b[0] - a[0], b[1] - a[1]];
    const length = Math.sqrt(acrossX * acrossX + acrossY * acrossY);
    return length < 0.2 || (acrossX * (y - a[1]) - acrossY * (x - a[0])) / length > depth;
  });

const extent = (points: readonly Point[], axis: 0 | 1): number => {
  const values = points.map((point) => point[axis]);
  return Math.max(...values) - Math.min(...values);
};

/** The places of the outline of the whole trunk, each with the direction in which the outline runs there. */
const outlineOf = (pieces: readonly (readonly Point[])[]): { at: Point; way: number }[] =>
  pieces.flatMap((piece) =>
    piece.flatMap((at, i) => {
      const [before, after] = [piece.at(i - 1) as Point, piece[(i + 1) % piece.length] as Point];
      if (pieces.some((other) => other !== piece && isInside(other, at, 0.05))) return [];
      return [{ at, way: Math.atan2(after[1] - before[1], after[0] - before[0]) }];
    }),
  );

const turnBetween = (a: number, b: number): number => {
  const turn = Math.abs(a - b) % (2 * Math.PI);
  return (Math.min(turn, 2 * Math.PI - turn) * 180) / Math.PI;
};

/**
 * The sharpest corner of the trunk below the neck: the largest turn between two places of the outline that lie beside each
 * other. The throat is left out, because it is a real crease where a chin goes to the chest.
 */
const sharpestTurn = (pose: PoseSpec, camera: CameraInput): number => {
  const { chest, headCenter } = projectLandmarks(pose, solid(camera));
  const isNeck = ({ at: [x, y] }: { at: Point }): boolean =>
    (x - chest.x) * (headCenter.x - chest.x) + (y - chest.y) * (headCenter.y - chest.y) > 0;
  const outline = outlineOf(piecesOf(trunkPath(pose, solid(camera)))).filter((place) => !isNeck(place));
  const beside = nearbyIn(outline, ({ at }) => at, 1.5);
  return Math.max(...outline.map(({ at, way }) => Math.max(...beside(at).map((other) => turnBetween(way, other.way)))));
};

describe('the trunk is a body in space', () => {
  /** Picture units for one stature: the hips of the rig are 0.123 apart. */
  const unitFrom = (pose: PoseSpec): number => {
    const { hipJointL, hipJointR } = projectLandmarks(pose, solid('front'));
    return (hipJointL.x - hipJointR.x) / 0.123;
  };

  test('in profile it is as deep as the table of the body says, not a line', () => {
    const pose = standing();
    const { hipCenter, chest } = projectLandmarks(pose, solid('left'));
    const unit = (hipCenter.y - chest.y) / 0.27;
    const depth = extent(piecesOf(trunkPath(pose, solid('left'))).flat(), 0) / unit;
    // The ribs are the deepest part of the table, and the smooth line through its rows swells by a trace beside them.
    expect(depth).toBeGreaterThanOrEqual(2 * 0.053);
    expect(depth).toBeLessThan(2 * 0.054);
  });

  test('from the front the hips are as wide as those of people, and narrower than the shoulders', () => {
    const pose = standing();
    const { hipCenter, chest } = projectLandmarks(pose, solid('front'));
    const unit = (hipCenter.y - chest.y) / 0.27;
    // ANSUR II, hip breadth over stature: 0.197 in men, 0.217 in women. https://www.openlab.psu.edu/ansur2/
    const hips = piecesOf(trunkPath(pose, solid('front'))).flat().filter(([, y]) => y > hipCenter.y - 0.04 * unit);
    expect(extent(hips, 0) / unit).toBeCloseTo((0.197 + 0.217) / 2, 3);
    expect(extent(piecesOf(trunkPath(pose, solid('front'))).flat(), 0) / unit).toBeCloseTo(0.254, 3);
  });

  test('a twist of the thorax changes the outline from the front', () => {
    const ribs = (joints: string): number => {
      const pose = standing(joints);
      const { chest, waist } = projectLandmarks(pose, solid('front'));
      // Halfway between the waist and the line of the shoulders there is neither an arm nor a hip.
      const row = (chest.y + waist.y) / 2;
      const across = piecesOf(trunkPath(pose, solid('front'))).flat().filter(([, y]) => Math.abs(y - row) < 1);
      return extent(across, 0) / unitFrom(pose);
    };
    expect(ribs('{}')).toBeGreaterThan(0.15);
    // This row is the joint below the thorax, where a twist of 60 degrees has turned the ribs by 30.
    const half = (30 * Math.PI) / 180;
    expect(ribs('{ thorax: { twist: 60 } }')).toBeCloseTo(2 * Math.hypot(0.078 * Math.cos(half), 0.053 * Math.sin(half)), 2);
    expect(ribs('{ thorax: { twist: 60 } }')).toBeLessThan(0.95 * ribs('{}'));
  });
});

describe('the outline', () => {
  test.each(['marjaryasana', 'urdhva-dhanurasana'])('%s has no corner in profile', (id) => {
    for (const camera of ['left', 'right'] as const) expect(sharpestTurn(bundled(id), camera), camera).toBeLessThan(20);
  });

  test.each(['ardha-matsyendrasana', 'parivrtta-trikonasana', 'uttanasana'])('%s mirrored has the mirrored outline', (id) => {
    const pose = bundled(id);
    const seen = piecesOf(trunkPath(pose, solid('front'))).flat();
    const mirrored = piecesOf(trunkPath(mirrorPose(pose), solid('front'))).flat();
    // Every place of one outline lies on the other one, folded over at the middle of the picture.
    const onMirrored = nearbyIn(mirrored, ([x, y]) => [SIZE - x, y], 1);
    expect(seen.length).toBeGreaterThan(100);
    expect(seen.filter((at) => onMirrored(at).length === 0)).toEqual([]);
  });

  const FOLDS: readonly (readonly [string, CameraInput])[] = [
    ['uttanasana', 'left'], ['paschimottanasana', 'left'], ['urdhva-dhanurasana', 'left'], ['ustrasana', 'left'],
    ['ardha-matsyendrasana', 'front'], ['savasana', 'back'], ['savasana', 'top'],
  ];
  test.each(FOLDS)('of %s from %s has no line inside the trunk', (id, camera) => {
    const pose = bundled(id);
    const line = { figure: { body: 'outline', strokeWidth: 0.012 } } as const;
    const options: RenderOptions = { camera, width: SIZE, height: SIZE, styleOverride: line };
    const svg = renderSvg(pose, options);
    // The trunk alone: its line and its paper, without the limbs and the head that lie over it.
    const trunk = [...svg.matchAll(/<path data-part="torso[^>]*>/g)].map(([path]) => path).join('');
    const picture = PNG.sync.read(renderPng(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SIZE} ${SIZE}" width="${SIZE}" height="${SIZE}"><rect width="${SIZE}" height="${SIZE}" fill="#ffffff"/>${trunk}</svg>`));
    const inside = piecesOf(/data-part="torso-inside" d="([^"]+)"/.exec(svg)?.[1] ?? '');
    // The line lies half in the paper.
    const depth = 0.6 * Number(/data-part="torso"[^>]* stroke-width="([^"]+)"/.exec(svg)?.[1]) + 1;
    const middles = inside.flatMap((piece) => piece.filter((at) => inside.some((other) => isInside(other, at, depth))));
    expect(middles.length).toBeGreaterThan(100);
    const greys = middles.map(([x, y]) => picture.data[(Math.round(y) * SIZE + Math.round(x)) * 4]);
    expect(Math.min(...(greys as number[]))).toBe(255);
  });
});

describe('the head on the trunk', () => {
  const order = (id: string, camera: CameraInput): string[] =>
    [...renderSvg(bundled(id), solid(camera)).matchAll(/data-(?:bone|part)="(head|torso)"/g)].map(([, name = '']) => name);

  test.each(['front', 'back', 'left', 'right'] as const)('of an upright figure is whole from the %s: the neck ends under it', (camera) => {
    expect(order('tadasana', camera)[0]).toBe('torso');
  });

  test('is behind the trunk where it hangs far behind it', () => {
    expect(order('marjaryasana', 'back').at(-1)).toBe('torso');
  });
});
