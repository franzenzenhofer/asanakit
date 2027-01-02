import { describe, expect, test } from 'vitest';
import { type EndRadii, LIMB_RADII } from '../../core/body.js';
import { dot3, len3, normalize3, sub3, type Vec3 } from '../../core/vec3.js';
import { completePose, MUSCLE_IDS, type PoseSpec, type PoseSpecInput } from '../../format/index.js';
import { solvePose } from '../../solve.js';
import { setOnFloor } from '../figure-solids.js';
import { renderSvg } from '../scene.js';
import { STYLES } from '../styles.js';
import { type MuscleSheet, muscleSheets } from './muscle-sheets.js';
import type { Over } from './sheet-height.js';

const poseOf = (figure: PoseSpecInput['figure'], muscles: PoseSpecInput['muscles']): PoseSpec =>
  completePose({ asanakit: 4, kind: 'pose', id: 'test', name: 'Test', figure, muscles });

const WORK = { engaged: ['quadriceps'], stretched: ['hamstrings'] } as const;
const STANDING = poseOf({}, { engaged: ['quadriceps'], stretched: ['hamstrings'] });
const { anatomy, outline } = STYLES;

describe('muscles as sheets on the skin', () => {
  const skeleton = solvePose(STANDING);
  const sheets = muscleSheets(skeleton, anatomy, { engaged: [...WORK.engaged], stretched: [...WORK.stretched] });

  test('a working muscle is one sheet on each thigh, a stretched one has stripes, and each strip lies on its ground', () => {
    const count = (id: string, colour: string): number => sheets.filter((sheet) => sheet.id === id && sheet.colour === colour).length;
    expect(count('quadriceps', anatomy.muscles.engaged)).toBe(2);
    expect(count('quadriceps', anatomy.background)).toBe(2);
    expect(count('hamstrings', anatomy.background)).toBe(2);
    expect(count('hamstrings', anatomy.muscles.stretched)).toBeGreaterThan(6);
  });

  test('a muscle with a side is on that side only, and where it works and is stretched the stripes lie on the patch', () => {
    const drawn = (work: Parameters<typeof muscleSheets>[2]): string[] => [...new Set(muscleSheets(skeleton, anatomy, work)
      .filter(({ colour }) => colour !== anatomy.background)
      .map(({ id, colour, rows }) => `${id} ${colour === anatomy.muscles.engaged ? 'works' : 'is stretched'} at the ${(rows[0]?.[12]?.[0] ?? 0) > 0 ? 'left' : 'right'}`))];
    expect(drawn({ engaged: ['quadricepsL'], stretched: ['quadricepsR'] })).toEqual(['quadricepsR is stretched at the right', 'quadricepsL works at the left']);
    expect(drawn({ engaged: ['quadricepsL'], stretched: ['quadriceps'] })).toEqual(['quadricepsR is stretched at the right', 'quadricepsL works at the left', 'quadricepsL is stretched at the left']);
    expect(drawn({ engaged: ['quadriceps'], stretched: ['quadricepsL'] })).toEqual(['quadricepsR works at the right', 'quadricepsL works at the left', 'quadricepsL is stretched at the left']);
    expect(drawn({ engaged: [], stretched: ['obliquesL'] })).toEqual(['obliquesL is stretched at the left']);
  });

  test('the two sides of a muscle along the spine keep the paper between them that a picture has', () => {
    const erectors = muscleSheets(skeleton, anatomy, { engaged: ['erectorSpinae'], stretched: [] }).filter(({ colour }) => colour === anatomy.muscles.engaged);
    expect(erectors).toHaveLength(2);
    const fromMiddle = erectors.flatMap(({ rows }) => rows.flat()).map(([x]) => Math.abs(x));
    expect(Math.min(...fromMiddle)).toBeGreaterThan(anatomy.muscles.gap / 2);
  });

  test('they lie over the paper, which ends inside the line, and not beyond the body', () => {
    const { start, end } = skeleton.bones.thighL;
    const along = normalize3(sub3(end, start));
    const radii = sheets.filter(({ rows }) => (rows[0]?.[0]?.[0] ?? 0) > 0).flatMap(({ rows }) => rows.flat()).flatMap((point: Vec3) => {
      const from = sub3(point, start);
      const share = dot3(from, along) / skeleton.bones.thighL.length;
      const radius = Math.sqrt(Math.max(dot3(from, from) - dot3(from, along) ** 2, 0));
      // Above the joint the skin is a ball.
      return share < 0 ? [] : [radius - (0.042 + (0.029 - 0.042) * share)];
    });
    for (const beyond of radii.filter((radius) => radius > -0.02)) {
      expect(beyond).toBeGreaterThan(-anatomy.figure.strokeWidth / 2 + 0.001);
      expect(beyond).toBeLessThan(0);
    }
    expect(radii.length).toBeGreaterThan(100);
  });

  test('however many muscles a pose works, none of their sheets reaches out of the skin, where it would cover the line', () => {
    const every = muscleSheets(skeleton, anatomy, { engaged: [...MUSCLE_IDS], stretched: [] });
    const { start, end, length } = skeleton.bones.thighL;
    const along = normalize3(sub3(end, start));
    const onThigh = every.filter(({ id }) => id === 'quadriceps' || id === 'hamstrings' || id === 'adductors').flatMap(({ rows }) => rows.flat());
    const beyond = onThigh.filter(([x]) => x > 0).flatMap((point) => {
      const from = sub3(point, start);
      const share = dot3(from, along) / length;
      const { start: top, end: knee } = LIMB_RADII.thighL as EndRadii;
      return share < 0 ? [] : [Math.sqrt(dot3(from, from) - dot3(from, along) ** 2) - (top + (knee - top) * share)];
    });
    expect(beyond.length).toBeGreaterThan(100);
    expect(Math.max(...beyond)).toBeLessThan(0);
  });

  test('where the body bulges over the rings like a wall, a patch and its ground go up together and without a step', () => {
    const WALL = 0.02;
    const work = { engaged: ['erectorSpinae'], stretched: [] } as const;
    const sheetsOver = (over: Over): MuscleSheet[] => muscleSheets(skeleton, anatomy, { engaged: [...work.engaged], stretched: [] }, over);
    const middle = skeleton.landmarks.chest[1];
    const [flat, raised] = [sheetsOver(() => 0), sheetsOver(([, y]) => (y > middle ? WALL : 0))];
    // The ground has one more point at both ends of a row.
    const heights = raised.map(({ rows }, n) => rows.map((row, i) => row.map((point, k) => len3(sub3(point, flat[n]?.rows[i]?.[k] as Vec3)))));
    const [ground = [], patch = []] = heights;
    expect(patch.flatMap((row, i) => row.map((height, k) => Math.abs(height - (ground[i]?.[k + 1] as number))))
      .every((difference) => difference < 1e-9)).toBe(true);
    expect(Math.max(...patch.flat())).toBeCloseTo(WALL, 9);
    expect(Math.min(...patch.flat())).toBe(0);
    // Nothing is lifted where the body does not bulge: there it would float.
    flat[1]?.rows.forEach((row, i) => row.forEach(([, y], k) => { if (y < middle - 0.01) expect(patch[i]?.[k]).toBe(0); }));
    const steps = patch.slice(1).flatMap((row, i) => row.map((height, k) => Math.abs(height - (patch[i]?.[k] as number))));
    expect(Math.max(...steps)).toBeLessThan(WALL / 1.2);
  });

  test('a style without muscles has none', () => {
    expect(muscleSheets(skeleton, outline, { engaged: [...WORK.engaged], stretched: [] })).toEqual([]);
  });
});

test('on paper the muscles of a lying figure are raised with its body', () => {
  const lying = poseOf({ root: { pitch: -90 } }, { engaged: ['quadriceps'], stretched: [] });
  const solved = solvePose(lying);
  const raised = setOnFloor(solved, anatomy);
  expect(raised.bounds.minY).toBeGreaterThan(solved.bounds.minY + 0.03);
  const muscles = (skeleton?: typeof solved): string[] =>
    renderSvg(lying, { style: 'anatomy', camera: 'side', ...(skeleton === undefined ? {} : { skeleton }) }).match(/<path data-muscle="[^>]*>/g) ?? [];
  expect(muscles().length).toBeGreaterThan(0);
  expect(muscles()).toEqual(muscles(raised));
});
