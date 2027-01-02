/** Where the lines of an outlined body end, in all bundled poses: no hook in the middle of the trunk, and no far line that stops halfway beside a near one. */
import { expect, test } from 'vitest';
import type { CameraInput, PoseSpec } from '@franzenzenhofer/asanakit-engine';
import { asanasFor } from '../sample.js';
import { breathe } from './breathe.js';
import { between, isNear, lengthOf, outlinePicture, type OutlinePicture, type Segment, segmentsOf, type Stroke } from './contour-lines.js';
import { type Point, windingAt } from './path-points.js';

/** Looked at enlarged, and right. Another fault of the same part has the same name here, so each says what is seen there. */
const KNOWN: readonly string[] = [
  // The side of the trunk ends at the line of the upper arm, in the corner of the armpit.
  'triang-mukha-eka-pada-paschimottanasana: torso has a hook',
  // The finger tips of the far hand come out from under the near hand little by little.
  'salabhasana-b: handL stops',
  // The far hand goes down behind the near leg, between the wrist and the finger tips.
  'urdhva-prasarita-padasana: handL stops',
  // The far thigh ends in the crotch, half under the near one, which runs on to the seat.
  'urdhva-mukha-paschimottanasana: thighL stops',
  // The far foot stands close behind the near one, and its line goes in under the line of the near sole.
  'parivrtta-paschimottanasana: footL stops',
];

const poses = asanasFor(import.meta.url, KNOWN);
const VIEWS = ['own', 'front', 'back', 'right', 'three-quarter'] as const;
const cameraOf = (pose: PoseSpec, view: (typeof VIEWS)[number]): CameraInput => (view === 'own' ? pose.camera : view);

/** The place of a fault moves with every change of a joint. */
const withoutPlace = (fault: string): string => fault.replace(/ at \d+,\d+$/, '');

const faultsFrom = async (view: (typeof VIEWS)[number], faultsIn: (picture: OutlinePicture) => string[]): Promise<string[]> => {
  const faults: string[] = [];
  for (const pose of poses) {
    await breathe();
    faults.push(...faultsIn(outlinePicture(pose, cameraOf(pose, view), 'outline')).map((fault) => `${pose.id}: ${fault}`));
  }
  return faults.filter((fault) => !KNOWN.includes(withoutPlace(fault)));
};

const isRing = ([first, ...rest]: readonly Point[]): boolean => {
  const last = rest.at(-1);
  return first !== undefined && last !== undefined && Math.hypot(first[0] - last[0], first[1] - last[1]) < 0.01;
};

/** A line from each of its two ends. */
const fromBothEnds = ({ points }: Stroke): (readonly Point[])[] => (isRing(points) ? [] : [points, [...points].reverse()]);

const directionOf = ([[ax, ay], [bx, by]]: Segment): number => (Math.atan2(by - ay, bx - ax) * 180) / Math.PI;
const turnBetween = (a: Segment, b: Segment): number => Math.abs(((directionOf(a) - directionOf(b) + 540) % 360) - 180);

/** The pieces of a line up to this length from its beginning. */
const beginningOf = (points: readonly Point[], length: number): Segment[] => {
  let way = 0;
  return segmentsOf(points).filter((segment) => {
    const isIn = way < length;
    way += lengthOf(segment);
    return isIn;
  });
};

const written = ([x, y]: Point): string => `${x.toFixed(0)},${y.toFixed(0)}`;

/** In line widths: a shorter turn is the end of an arc that leans on another line. */
const LEAST = 1.3;

/** Lines of a limb or of the trunk that end inside the body, far from every other line, and turn by more than 75 degrees before. */
const hooksIn = ({ strokes, head, line, papers }: OutlinePicture): string[] => strokes.filter(({ part }) => !/^(?:hand|foot)/.test(part)).flatMap((stroke) => {
  const others = [...strokes.filter((other) => other !== stroke).flatMap(({ points }) => segmentsOf(points)), ...head];
  const isInBody = ([x, y]: Point): boolean => [[-2, 0], [2, 0], [0, -2], [0, 2]]
    .every(([right, down]) => papers.some((paper) => windingAt([paper], [x + (right as number) * line, y + (down as number) * line]) !== 0));
  return fromBothEnds(stroke).flatMap((points) => {
    // Steps to the side that are this short nobody sees.
    const last = beginningOf(points, 3.5 * line).filter((segment) => lengthOf(segment) > 0.15 * line);
    const first = last[0];
    const at = first === undefined ? -1 : last.findIndex((segment) => turnBetween(first, segment) > 75);
    if (first === undefined || at < 0 || lengthOf(last.slice(0, at).flat()) < LEAST * line) return [];
    const places = last.slice(0, at).map(([from, to]) => between(from, to, 0.5));
    const isLoose = places.every((place) => isInBody(place) && !isNear(place, others, 1.2 * line));
    return isLoose ? [`${stroke.part} has a hook at ${written(points[0] as Point)}`] : [];
  });
});

test.each(VIEWS)('no line turns round in the body before it ends, seen from %s', async (view) => {
  expect(await faultsFrom(view, hooksIn)).toEqual([]);
});

/** In line widths: this near to each other two lines end at one place. */
const TOGETHER = 1;

/** Ends of grey lines that stop beside a black one of the other arm or leg which goes on: farther away than where it would be hidden, and nearer than where the two are two. */
const stepsIn = ({ strokes, head, line }: OutlinePicture): string[] => {
  const black = strokes.filter(({ part }) => part.endsWith('R')).flatMap(({ points }) => segmentsOf(points));
  const grey = strokes.filter(({ part }) => part.endsWith('L'));
  // The inner lines of two closed legs run side by side up into the crotch, and both end there.
  const endsOfBlack = strokes.filter(({ part }) => part.endsWith('R')).flatMap((stroke) => fromBothEnds(stroke).map(([end]) => end as Point));
  return grey.flatMap((stroke) => fromBothEnds(stroke).flatMap((points) => {
    const all = [...strokes.filter((other) => other !== stroke).flatMap((other) => segmentsOf(other.points)), ...head];
    const [first] = segmentsOf(points);
    const end = points[0] as Point;
    // At a knee or an ankle it goes on as the line of the next part.
    const goesOn = grey.some((other) => other !== stroke && isNear(end, segmentsOf(other.points), 0.6 * line));
    const endsTogether = endsOfBlack.some((other) => lengthOf([end, other]) < TOGETHER * line);
    if (first === undefined || goesOn || endsTogether || lengthOf(points) < 6 * line) return [];
    const isAlong = (segment: Segment): boolean => Math.min(turnBetween(first, segment), 180 - turnBetween(first, segment)) < 12;
    // Where a third line crosses, both end under it.
    const isCrossed = isNear(end, all.filter((segment) => !isAlong(segment)), 1.2 * line);
    return !isCrossed && isNear(end, black.filter(isAlong), 0.45 * line) && !isNear(end, black, 0.3 * line) ? [`${stroke.part} stops at ${written(end)}`] : [];
  }));
};

test.each(VIEWS)('no far line stops halfway beside a near one, seen from %s', async (view) => {
  expect(await faultsFrom(view, stepsIn)).toEqual([]);
});
