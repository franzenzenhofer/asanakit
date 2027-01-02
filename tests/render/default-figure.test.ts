/**
 * The character of the default figure: the traditional hand-drawn asana stick figure of
 * `docs/design/figure-reference.png`. This is the owner's decision (docs/roadmap/E5-visualization-quality.md),
 * so a red test here means the figure became something else: repair the drawing, not the test.
 *
 * The limits are wide on purpose. Gaps, the shape of the head seen from above, or what hides what may be
 * repaired without touching this file.
 */
import { describe, expect, test } from 'vitest';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import { type CameraInput, type PoseSpec, solvePose } from '@franzenzenhofer/asanakit-engine';
import { type Figure, figureOf, leftSideTones, LINE, type Run } from './ink.js';

const library = bundledLibrary();

const poseOf = (id: string): PoseSpec => {
  const pose = library.poses.get(id);
  if (pose === undefined) throw new Error(`The bundled library has no pose "${id}"`);
  return pose;
};

/** The poses of the reference picture, in its order. */
const REFERENCE = [
  'adho-mukha-svanasana', 'balasana', 'bhujangasana', 'navasana',
  'paschimottanasana', 'sukhasana', 'tadasana', 'ustrasana',
  'utkatasana', 'utthita-trikonasana', 'virabhadrasana-b', 'vrksasana',
].map(poseOf);

const TURNED: CameraInput = { azimuth: 40, elevation: 0 };
const VIEWS: readonly { name: string; camera: CameraInput }[] = [
  { name: 'front', camera: 'front' },
  { name: 'back', camera: 'back' },
  { name: 'right side', camera: 'right' },
  { name: 'left side', camera: 'left' },
  { name: 'turned', camera: TURNED },
];

/** All in fractions of the body height. */
const PEN = { min: 0.01, max: 0.03 };
const GROUND = { max: 0.014 };
const WANDER = { min: 0.001, max: 0.01 };

/** Lightness: 0 is black, 1 is the paper. */
const BLACK = { max: 0.2 };
const GREY = { min: 0.25, max: LINE };

const tadasana = figureOf(poseOf('tadasana'), 'front');

const widths = (runs: readonly Run[], figure: Figure): number[] => runs.map((run) => (run.end - run.start) / figure.stature);

const expectPenLines = (runs: readonly Run[], figure: Figure, where: string): void => {
  for (const width of widths(runs, figure)) {
    expect(width, `pen width at the ${where}`).toBeGreaterThanOrEqual(PEN.min);
    expect(width, `pen width at the ${where}`).toBeLessThanOrEqual(PEN.max);
  }
};

describe('the body is lines, without volume', () => {
  // Mountain Pose from the front. These heights lie between the joints, where no line touches another.
  test.each([
    { where: 'chest', height: 0.75, lines: 3, parts: 'arm, spine, arm' },
    { where: 'waist', height: 0.57, lines: 3, parts: 'arm, spine, arm' },
    { where: 'thighs', height: 0.38, lines: 2, parts: 'leg, leg' },
    { where: 'shins', height: 0.15, lines: 2, parts: 'leg, leg' },
  ])('the $where are $lines thin pen lines: $parts', ({ where, height, lines }) => {
    const runs = tadasana.across(tadasana.row(height));
    expect(runs, `lines across the ${where}`).toHaveLength(lines);
    expectPenLines(runs, tadasana, where);
  });

  // Warrior II holds the arms and legs away from the trunk, so from every side the trunk is seen alone.
  test.each(VIEWS)('the trunk is one thin pen line, seen from: $name', ({ camera }) => {
    const pose = poseOf('virabhadrasana-b');
    const figure = figureOf(pose, camera);
    const { hipCenter, chest } = solvePose(pose).landmarks;
    for (const part of [0.2, 0.5, 0.85]) {
      const runs = figure.across(figure.row(hipCenter[1] + (chest[1] - hipCenter[1]) * part));
      expect(runs, 'lines across the trunk').toHaveLength(1);
      expectPenLines(runs, figure, 'trunk');
    }
  });
});

/** The middle of the first or the last line in a row. */
const middleIn = (figure: Figure, y: number, lineAt: 0 | -1): number => {
  const run = figure.across(y).at(lineAt);
  if (run === undefined) throw new Error(`No line in row ${y}`);
  return (run.start + run.end) / 2;
};

/** How far a line strays at most from the same line of another figure, between two heights. */
const strayFrom = (ruled: Figure, figure: Figure, lineAt: 0 | -1, [from, to]: readonly [number, number]): number => {
  const rows = Array.from({ length: figure.row(to) - figure.row(from) + 1 }, (_, i) => figure.row(from) + i);
  return Math.max(...rows.map((y) => Math.abs(middleIn(figure, y, lineAt) - middleIn(ruled, y, lineAt)))) / figure.stature;
};

test('the lines are drawn by hand: they stray a little from the ruler', () => {
  const ruled = figureOf(poseOf('tadasana'), 'front', { hand: 0 });
  const thigh = [0.4, 0.3] as const;
  const shin = [0.24, 0.08] as const;
  const strays = ([0, -1] as const).flatMap((leg) => [strayFrom(ruled, tadasana, leg, thigh), strayFrom(ruled, tadasana, leg, shin)]);
  // One of them may happen to come out straight, as with any hand; not all four.
  expect(Math.max(...strays), 'stray of a leg from the ruler').toBeGreaterThan(WANDER.min);
  expect(Math.max(...strays), 'stray of a leg from the ruler').toBeLessThan(WANDER.max);
});

describe('the head is an open oval', () => {
  const headHeight = solvePose(poseOf('tadasana')).landmarks.headCenter[1];

  test.each(VIEWS)('a thin black outline around paper, seen from: $name', ({ camera }) => {
    const figure = figureOf(poseOf('tadasana'), camera);
    const y = figure.row(headHeight);
    const runs = figure.across(y);
    const [left, right] = [runs[0], runs.at(-1)];
    if (left === undefined || right === undefined || left === right) {
      throw new Error('The head is not open: one stretch of ink from edge to edge');
    }
    expectPenLines([left, right], figure, 'outline of the head');
    expect(left.tone, 'outline of the head').toBeLessThan(BLACK.max);
    expect(right.tone, 'outline of the head').toBeLessThan(BLACK.max);

    // A mark that says where the face is may stand in it; a fill may not.
    const inside = Array.from({ length: right.start - left.end }, (_, i) => figure.tone(left.end + i, y));
    const open = inside.filter((tone) => tone >= LINE).length / inside.length;
    expect(open, 'open part of the head').toBeGreaterThan(0.8);
  });

  test('from the front it is taller than wide, and a seventh of the body', () => {
    const { stature, top, across, row } = tadasana;
    const outer = (y: number): number => {
      const runs = across(y);
      return ((runs.at(-1)?.end ?? 0) - (runs[0]?.start ?? 0)) / stature;
    };
    let neck = row(headHeight);
    while (outer(neck) > PEN.max) neck += 1;
    const [tall, wide] = [(neck - top) / stature, outer(row(headHeight))];
    expect(tall, 'height of the head').toBeGreaterThan(0.11);
    expect(tall, 'height of the head').toBeLessThan(0.17);
    expect(tall / wide, 'height of the head to its width').toBeGreaterThan(1.1);
    expect(tall / wide, 'height of the head to its width').toBeLessThan(1.6);
  });
});

describe('the left side of the body is grey, the right side is black', () => {
  test.each([
    { name: 'front', camera: 'front', leftIsAt: -1, rightIsAt: 0 },
    { name: 'back', camera: 'back', leftIsAt: 0, rightIsAt: -1 },
  ] as const)('in Mountain Pose from the $name', ({ camera, leftIsAt, rightIsAt }) => {
    const figure = figureOf(poseOf('tadasana'), camera);
    const thighs = figure.across(figure.row(0.38));
    expect(thighs.at(rightIsAt)?.tone, 'tone of the right thigh').toBeLessThan(BLACK.max);
    expect(thighs.at(leftIsAt)?.tone, 'tone of the left thigh').toBeGreaterThan(GREY.min);
    expect(thighs.at(leftIsAt)?.tone, 'tone of the left thigh').toBeLessThan(GREY.max);
  });

  test.each(VIEWS)('wherever a left limb of the reference poses is in sight, seen from: $name', ({ name, camera }) => {
    const byPose = new Map(REFERENCE.map((pose) => [pose.id, leftSideTones(pose, camera)]));
    expect([...byPose.values()].flat().length, 'pixels of left limbs in sight').toBeGreaterThan(200);
    for (const [id, tones] of byPose) {
      // From the right the left limbs hide behind the right ones, in some poses completely.
      if (name !== 'right side') expect(tones.length, `pixels of left limbs of ${id}`).toBeGreaterThan(50);
      const [darkest, lightest] = tones.reduce(([low, high], tone) => [Math.min(low, tone), Math.max(high, tone)], [1, 0]);
      if (tones.length === 0) continue;
      expect(darkest, `darkest left limb of ${id}`).toBeGreaterThan(GREY.min);
      expect(lightest, `lightest left limb of ${id}`).toBeLessThan(GREY.max);
    }
  });
});

test('the ground is one thin line', () => {
  const figure = figureOf(poseOf('utkatasana'), 'side');
  const nearFloor = figure.row(0.05);
  const inked = figure.columns().filter((runs) => runs.length > 0);
  // From its left end to the hips above it, nothing but the ground is in a column.
  const beside = inked.slice(0, inked.findIndex((runs) => (runs[0]?.start ?? 0) < nearFloor));
  expect(beside.length / figure.stature, 'length of the ground beside the figure').toBeGreaterThan(0.3);
  // From the side a mat is two pen strokes on nearly the same way: they cross, so a column meets one or both.
  expect(Math.max(...beside.map((runs) => runs.length)), 'strokes of the ground').toBeLessThanOrEqual(2);
  const thickness = beside.map((runs) => Math.max(...widths(runs, figure))).sort((a, b) => a - b);
  expect(thickness[Math.floor(thickness.length / 2)], 'usual thickness of the ground').toBeLessThan(GROUND.max);
});
