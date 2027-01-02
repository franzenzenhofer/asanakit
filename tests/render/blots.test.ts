/** No two lines of one tone run side by side so close that they look like one thick line or a wedge, in all bundled poses. */
import { expect, test, vi } from 'vitest';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import type { CameraInput, PoseSpec } from '@franzenzenhofer/asanakit-engine';
import { breathe } from './breathe.js';
import { between, lengthOf, outlinePicture, type OutlinePicture, type Segment, segmentsOf, type Stroke } from './contour-lines.js';
import type { Point } from './path-points.js';

vi.setConfig({ testTimeout: 180_000 });

const poses = [...bundledLibrary().poses.values()];
const VIEWS = ['own', 'front', 'back', 'right', 'three-quarter'] as const;
const cameraOf = (pose: PoseSpec, view: (typeof VIEWS)[number]): CameraInput => (view === 'own' ? pose.camera : view);

/** In line widths: nearer than the first two lines are one, and farther than the second there is white between them. Up to the third they may run so. */
const ONE = 0.35;
const TWO = 1.6;
const LONGEST = 4;

/** Where a knee, an elbow or an ankle is folded flat, its two lines part slowly, and the wedge between them is the corner itself. */
const LONGEST_AT_A_JOINT = 6.5;
const JOINED: Readonly<Record<string, string>> = { thigh: 'shin', shin: 'foot', upperArm: 'forearm', forearm: 'hand' };
const areJoined = (a: Stroke, b: Stroke): boolean => JOINED[a.part.slice(0, -1)] === b.part.slice(0, -1) || JOINED[b.part.slice(0, -1)] === a.part.slice(0, -1);

/** Looked at, and right: the forearm lies on the thigh, and the lines of both begin at the hip; the arm holds the lifted leg. In Niralamba Sarvangasana II the hands lie at the thighs. */
const KNOWN: readonly string[] = [
  'eka-pada-rajakapotasana: thighR beside forearmR for 5.1 at 513,691', 'supta-padangusthasana: shinR beside forearmR for 4.4 at 253,344',
  'ashva-sanchalanasana: thighL beside forearmL for 4.1 at 369,658', 'tadasana: torso beside upperArmR for 4.6 at 550,383',
  'baddha-utthita-parsvakonasana: upperArmR beside forearmR for 7.1 at 333,417', 'utthan-pristhasana: thighR beside torso for 5.6 at 630,418',
  'niralamba-sarvangasana-ii: thighR beside handR for 4.7 at 526,509',
];

/** How far a place is from a line beside it that runs the same way, or nothing if none is there. */
const besideOf = (at: Point, [[ax, ay], [bx, by]]: Segment, [[cx, cy], [dx, dy]]: Segment): number => {
  const [ux, uy] = [dx - cx, dy - cy];
  const length = Math.hypot(ux, uy);
  const along = ((at[0] - cx) * ux + (at[1] - cy) * uy) / length;
  const isAlong = Math.abs((bx - ax) * ux + (by - ay) * uy) > 0.85 * length * Math.hypot(bx - ax, by - ay);
  return length > 0 && isAlong && along >= 0 && along <= length ? Math.abs((at[0] - cx) * uy - (at[1] - cy) * ux) / length : Infinity;
};

/** A line in steps of a quarter of its width. */
const stepsOf = ({ points }: Stroke, line: number): Segment[] => segmentsOf(points).flatMap(([from, to]) => {
  const count = Math.ceil(lengthOf([from, to]) / (line / 4));
  return Array.from({ length: count }, (_, i): Segment => [between(from, to, i / count), between(from, to, (i + 1) / count)]);
});

const isGrey = ({ part }: Stroke): boolean => part.endsWith('L');

const blotsIn = ({ strokes, line }: OutlinePicture): string[] => strokes.flatMap((stroke, i) => {
  const others = strokes.slice(0, i).filter((other) => other.part !== stroke.part && isGrey(other) === isGrey(stroke));
  return others.flatMap((other) => {
    const segments = segmentsOf(other.points);
    let [run, longest, at]: [number, number, Point | null] = [0, 0, null];
    for (const step of stepsOf(stroke, line)) {
      const middle = between(step[0], step[1], 0.5);
      const distance = Math.min(...segments.map((segment) => besideOf(middle, step, segment)));
      run = distance > ONE * line && distance < TWO * line ? run + lengthOf(step) : 0;
      if (run > longest) [longest, at] = [run, middle];
    }
    return longest > (areJoined(stroke, other) ? LONGEST_AT_A_JOINT : LONGEST) * line && at !== null ? [`${stroke.part} beside ${other.part} for ${(longest / line).toFixed(1)} at ${at.map((n) => n.toFixed(0)).join(',')}`] : [];
  });
});

test.each(VIEWS)('no two lines of one tone are one blot, seen from %s', async (view) => {
  const blots: string[] = [];
  for (const pose of poses) {
    await breathe();
    blots.push(...blotsIn(outlinePicture(pose, cameraOf(pose, view), 'outline')).map((blot) => `${pose.id}: ${blot}`));
  }
  expect(blots.filter((blot) => !KNOWN.includes(blot))).toEqual([]);
});
