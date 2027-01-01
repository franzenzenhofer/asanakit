/**
 * In a line figure the parts that a pose says are on the floor meet the line of the floor, and a head in the air keeps clear of it. Read from the
 * printed pictures, because that is where somebody sees paper between a knee and the floor.
 */
import { describe, expect, test } from 'vitest';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import {
  type CameraInput, type LandmarkId, lowestPointOf, type PoseSpec, projectLandmarks, renderSvg, type Skeleton, solvePose, type StyleId, STYLES,
} from '@franzenzenhofer/asanakit-engine';
import { breathe } from './breathe.js';
import { drawnSkeleton } from './drawn-skeleton.js';
import { pathContours, type Point } from './path-points.js';
import { unitsPerStature } from './picture-scale.js';

const poses = [...bundledLibrary().poses.values()];
const LINES = (Object.keys(STYLES) as StyleId[]).filter((id) => STYLES[id].figure.body === 'line');
const VIEWS = ['own', 'front', 'back', 'left', 'right'] as const;
const CASES = LINES.flatMap((style) => VIEWS.map((view) => [style, view] as const));

/** In picture units, along a straight part of a path: closer together than the widest line is wide. */
const STEP = 1;

/** Every point of the ink of a part, in small steps. A ruled line is a path with a width, a pen mark the outline of its ink. */
interface Ink {
  readonly points: readonly Point[];
  readonly half: number;
}

const alongEdges = (points: readonly Point[]): Point[] =>
  points.slice(1).flatMap(([x, y], i) => {
    const [fromX, fromY] = points[i] as Point;
    const steps = Math.ceil(Math.hypot(x - fromX, y - fromY) / STEP);
    return Array.from({ length: steps + 1 }, (_, step): Point => [fromX + ((x - fromX) * step) / steps, fromY + ((y - fromY) * step) / steps]);
  }).filter(([x]) => Number.isFinite(x));

const inkOf = (svg: string, part: RegExp): Ink[] =>
  [...svg.matchAll(/<path data-(?:bone|part|prop)="([\w-]+)"[^>]* d="([^"]*)"([^>]*)>/g)].filter(([, name = '']) => part.test(name)).map(([, , d = '', rest = '']) => ({
    points: pathContours(d).flatMap(alongEdges), half: Number(/stroke-width="([\d.]+)"/.exec(rest)?.[1] ?? 0) / 2,
  }));

interface Picture {
  readonly floor: readonly Ink[];
  readonly bones: readonly Ink[];
  readonly svg: string;
  readonly rim: readonly Ink[];
  /** Picture units for one stature. */
  readonly unit: number;
  /** In picture units, how wide a line is on the paper. */
  readonly line: number;
  readonly places: ReturnType<typeof projectLandmarks>;
}

/** On a bare floor. What a pose stands on besides hides some of it. */
const pictureOf = (written: PoseSpec, style: StyleId, camera: CameraInput, skeleton: Skeleton): Picture => {
  const pose: PoseSpec = { ...written, annotations: [], props: written.props.filter(({ type }) => type === 'mat').slice(0, 1) };
  const options = { style, camera, skeleton, width: 800, height: 800 };
  const [svg, unit] = [renderSvg(pose, options), unitsPerStature(pose, options, skeleton)];
  const { hand, figure } = STYLES[style];
  const pressed = hand > 0 ? 0.75 : 1;
  return {
    svg, floor: inkOf(svg, /^mat$/), bones: inkOf(svg, /^(?!mat|head|occiput)/), rim: inkOf(svg, hand > 0 ? /^head-rim$/ : /^head$/),
    unit, line: figure.strokeWidth * pressed * unit, places: projectLandmarks(pose, options),
  };
};

/** The height of the upper edge of the floor line at this place. The pen wanders, so it is not the same everywhere. */
const floorAt = ({ floor, line }: Picture, x: number): number =>
  Math.min(...floor.flatMap(({ points, half }) => points.filter(([at]) => Math.abs(at - x) <= line / 2).map(([, y]) => y - half)));

/** How much paper there is between the ink at a place and the floor, in widths of a line, or null where nothing is drawn of it or the mat has ended. */
const paperUnder = (picture: Picture, { x, y }: { readonly x: number; readonly y: number }): number | null => {
  const low = picture.bones.flatMap(({ points, half }) =>
    points.filter((point) => Math.hypot(point[0] - x, point[1] - y) <= picture.line).map(([, at]) => at + half));
  const floor = floorAt(picture, x);
  return low.length === 0 || !Number.isFinite(floor) ? null : (floor - Math.max(...low)) / picture.line;
};

/** The same for a foot, at the lowest place of its line. */
const paperUnderFoot = (picture: Picture, foot: string): number | null => {
  const points = inkOf(picture.svg, new RegExp(`^${foot}$`)).flatMap(({ points: all, half }) => all.map(([x, y]) => ({ x, y: y + half })));
  if (points.length === 0) return null;
  const lowest = points.reduce((low, point) => (point.y > low.y ? point : low));
  const floor = floorAt(picture, lowest.x);
  return Number.isFinite(floor) ? (floor - lowest.y) / picture.line : null;
};

/** The same between the ring of the head and the floor. */
const paperUnderHead = (picture: Picture): number => {
  const low = Math.max(...picture.rim.flatMap(({ points, half }) => points.map(([, y]) => y + half)));
  return (floorAt(picture, picture.places.headCenter.x) - low) / picture.line;
};

const isLevel = (camera: CameraInput | undefined): boolean => typeof camera === 'string' ? camera !== 'top' && camera !== 'three-quarter' : (camera?.elevation ?? 0) === 0;
/** In widths of a line. */
const HALF = 0.5;

/** The line of a foot ends at the outer toes, beside the landmark. */
const FEET: Readonly<Partial<Record<LandmarkId, string>>> = { toeL: 'footL', toeR: 'footR' };
const HEAD: readonly LandmarkId[] = ['headCenter', 'headTop'];

describe.each(CASES)('in %s, seen from %s', (style, view) => {
  const seen = poses.map((pose) => ({ pose, camera: view === 'own' ? pose.camera : view })).filter(({ camera }) => isLevel(camera));

  test('every part in `contact` meets the line of the floor, and a head in the air does not', async () => {
    const found: string[] = [];
    for (const { pose, camera } of seen) {
      const skeleton = solvePose(pose);
      const picture = pictureOf(pose, style, camera, skeleton);
      for (const part of pose.contact.filter((id) => !HEAD.includes(id))) {
        const foot = FEET[part];
        const paper = foot === undefined ? paperUnder(picture, picture.places[part]) : paperUnderFoot(picture, foot);
        if (paper !== null && paper > HALF) found.push(`${pose.id}: ${paper.toFixed(2)} under ${part}`);
      }
      // A skull that is on the floor rests there, whether the pose says so or not.
      const rests = lowestPointOf(skeleton, 'headCenter') < 0.005 * skeleton.scale
        || HEAD.some((part) => pose.contact.includes(part) || pose.expect.some(({ onFloor }) => onFloor === part));
      if (!rests) {
        const paper = paperUnderHead(picture);
        if (paper < 1) found.push(`${pose.id}: ${paper.toFixed(2)} under the head`);
      }
      await breathe();
    }
    expect(found).toEqual([]);
  });
});

/** In widths of a line. */
const lineOf = (style: StyleId): number => STYLES[style].figure.strokeWidth;

describe.each(LINES)('in %s', (style) => {
  const drawn = poses.map((pose) => ({ pose, solved: solvePose(pose), skeleton: drawnSkeleton(pose, style) }));

  test('no bone of an arm or a leg is longer or shorter than before by more than the width of a line', () => {
    const found = drawn.flatMap(({ pose, solved, skeleton }) => Object.values(skeleton.bones).filter(({ group }) => group === 'arm' || group === 'leg')
      .filter(({ id, length }) => Math.abs(length - solved.bones[id].length) > lineOf(style) * solved.scale).map(({ id }) => `${pose.id}: ${id}`));
    expect(found).toEqual([]);
  });

  test.each([
    ['ashtanga-namaskara', 'kneeL'], ['ashtanga-namaskara', 'kneeR'], ['ardha-hanumanasana', 'ankleR'], ['ardha-chandrasana', 'handTipR'],
  ] as const)('the line of %s goes down to the floor at its %s', (id, part) => {
    const { solved, skeleton } = drawn.find(({ pose }) => pose.id === id) ?? expect.fail(id);
    expect(solved.landmarks[part][1]).toBeGreaterThan((lineOf(style) / 2) * solved.scale);
    expect(Math.abs(skeleton.landmarks[part][1])).toBeLessThan((lineOf(style) / 2) * solved.scale);
  });

  test('the lifted head of sirsasana-head-lifted has paper under it', () => {
    const { pose, solved } = drawn.find((each) => each.pose.id === 'sirsasana-head-lifted') ?? expect.fail('no such pose');
    expect(paperUnderHead(pictureOf(pose, style, pose.camera, solved))).toBeGreaterThan(1);
  });

  test('no part is drawn under the floor', () => {
    const found = drawn.flatMap(({ pose, skeleton }) => (Object.keys(skeleton.landmarks) as LandmarkId[]).filter((part) => !HEAD.includes(part))
      .filter((part) => skeleton.landmarks[part][1] < -lineOf(style) * skeleton.scale).map((part) => `${pose.id}: ${part} ${skeleton.landmarks[part][1].toFixed(4)}`));
    expect(found).toEqual([]);
  });
});
