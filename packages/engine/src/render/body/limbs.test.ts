/** The arms and legs of the styles with a body, measured in the drawing. */
import { describe, expect, test } from 'vitest';
import type { CameraInput } from '../../core/camera.js';
import { bodyPoint, HAND_AND_FOOT_PIECES, LIMB_RADII, OUTER_TOES } from '../../core/body.js';
import type { BoneId } from '../../core/types.js';
import { solvePose } from '../../solve.js';
import { parsePose, type PoseSpec } from '../../format/index.js';
import { projectLandmarks, renderSvg, type RenderOptions } from '../index.js';
import { pictureProjector } from '../in-picture.js';
import { sceneOf } from '../scene.js';
import type { Style } from '../styles.js';

const poseWith = (figure: string): PoseSpec =>
  parsePose(`asanakit: 4\nkind: pose\nid: t\nname: T\nfigure:\n${figure}`, 't.pose.yaml');

const STANDING = poseWith('  joints: {}\n');
const KNEE_UP = poseWith('  aim:\n    thighL: { azimuth: 0, elevation: 0 }\n    shinL: { azimuth: 0, elevation: -90 }\n');

type BodyMode = Style['figure']['body'];
/** Whole shapes, without the gaps where another part runs in front (interrupted.test.ts). */
const looks = (body: BodyMode, camera: CameraInput): RenderOptions => ({ camera, styleOverride: { figure: { body, occlusionGap: 0 } } });

const tagOf = (svg: string, bone: string): string => {
  const tag = new RegExp(`<path data-bone="${bone}"[^>]*>`).exec(svg)?.[0];
  if (tag === undefined) throw new Error(`Nothing is drawn for ${bone}`);
  return tag;
};
const shapeOf = (svg: string, bone: string): string => / d="([^"]+)"/.exec(tagOf(svg, bone))?.[1] ?? '';

/** The radii of a path in the order it is drawn: the arcs round its tip, then those round its start. */
const arcRadii = (path: string): number[] => [...path.matchAll(/A([\d.]+),/g)].map((m) => Number(m[1]));

const unit = (pose: PoseSpec, options: RenderOptions): number => sceneOf(pose, options).ctx.proj.s;

const LIMBS = Object.keys(LIMB_RADII) as BoneId[];

describe('the table of the body', () => {
  const CHAINS = [['upperArm', 'forearm'], ['thigh', 'shin']] as const;

  test.each(['L', 'R'] as const)('segments that meet are equally thick at their joint, side %s', (side) => {
    for (const chain of CHAINS) {
      chain.slice(1).forEach((bone, i) => {
        const upper = LIMB_RADII[`${chain[i] as (typeof chain)[number]}${side}`];
        expect(LIMB_RADII[`${bone}${side}`]?.start, bone).toBe(upper?.end);
      });
    }
  });

  test.each([['forearmL', 'handL'], ['forearmR', 'handR'], ['shinL', 'footL'], ['shinR', 'footR']] as const)(
    '%s ends in a ball, and %s begins with the same one',
    (limb, tip) => {
      const radius = LIMB_RADII[limb]?.end;
      expect(HAND_AND_FOOT_PIECES[tip]?.[0]?.[0]).toEqual({ at: [0, 0, 0], radii: { side: radius, up: radius, front: radius } });
    },
  );
});

const BODIES = ['solid', 'outline'] as const;

describe('a filled limb', () => {
  const body = 'solid';

  test('a thigh that points at the camera is a circle as wide as the thigh at the hip', () => {
    const options = looks(body, 'front');
    const path = shapeOf(renderSvg(KNEE_UP, options), 'thighL');
    const radius = (LIMB_RADII.thighL?.start ?? 0) * unit(KNEE_UP, options);
    const { hipJointL } = projectLandmarks(KNEE_UP, options);
    expect(path).toMatch(/^M[^A-Z]+A[^A-Z]+A[^A-Z]+Z$/);
    for (const drawn of arcRadii(path)) expect(drawn).toBeCloseTo(radius, 2);
    expect(Number(/^M([\d.]+),/.exec(path)?.[1])).toBeCloseTo(hipJointL.x + radius, 2);
  });

  test.each(['front', 'side', { azimuth: 40, elevation: 25 }] as CameraInput[])('every segment has the radii of the table, camera %j', (camera) => {
    const options = looks(body, camera);
    const svg = renderSvg(STANDING, options);
    const scale = unit(STANDING, options);
    for (const bone of LIMBS) {
      const { start = 0, end = 0 } = LIMB_RADII[bone] ?? {};
      const path = shapeOf(svg, bone);
      const radii = arcRadii(path);
      if (radii.length === 2) {
        expect(radii[0], bone).toBeCloseTo(Math.max(start, end) * scale, 2);
        continue;
      }
      expect(radii[0], `${bone}, tip`).toBeCloseTo(end * scale, 2);
      expect(radii[2], `${bone}, start`).toBeCloseTo(start * scale, 2);
    }
  });

  test('from the front the two sides mirror each other', () => {
    // In one tone: over a trunk of the other tone the arch of a thigh has a narrower seam.
    const figure = { body, occlusionGap: 0, stroke: '#111111', strokeLeft: '#111111' } as const;
    const svg = renderSvg(STANDING, { camera: 'front', width: 600, styleOverride: { figure } });
    /** Every point of a path as "x,y". Which way round it is drawn differs between the sides. */
    const places = (bone: BoneId, place: (x: number) => number): string[] =>
      [
        ...new Set(
          [...shapeOf(svg, bone).matchAll(/(-?[\d.]+),(-?[\d.]+)(?=[A-Z]|$)/g)].map(
            ([, x, y]) => `${place(Number(x)).toFixed(2)},${Number(y).toFixed(2)}`,
          ),
        ),
      ].sort();
    for (const left of LIMBS.filter((id) => id.endsWith('L'))) {
      const right = left.replace(/L$/, 'R') as BoneId;
      expect(places(left, (x) => x), left).toEqual(places(right, (x) => 600 - x));
    }
  });

  test.each(BODIES)('left and right keep their tones, %s', (body) => {
    const svg = renderSvg(STANDING, looks(body, 'front'));
    expect(tagOf(svg, 'shinL')).toMatch(/data-side="left".*"#6b6b6b"/);
    expect(tagOf(svg, 'shinR')).toMatch(/data-side="right".*"#111111"/);
  });
});

describe('an outline', () => {
  /** In statures. */
  const LINE_WIDTH = 0.012;
  const options = looks('outline', 'side');

  test('has no line across a joint: the lines of two segments meet at its sides', () => {
    const svg = renderSvg(STANDING, options);
    const { kneeL } = projectLandmarks(STANDING, options);
    const line = 0.5 * LINE_WIDTH * unit(STANDING, options);
    const ends = ['thighL', 'shinL'].flatMap((bone) => [...shapeOf(svg, bone).matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])] as const));
    const radius = (LIMB_RADII.shinL?.start ?? 0) * unit(STANDING, options);
    for (const [x, y] of ends) expect(Math.hypot(x - kneeL.x, y - kneeL.y)).toBeGreaterThan(radius - line);
  });

  test('is laid on the colour of the picture, and stays opaque in a picture without a background', () => {
    const papers = (background: string): Set<string | undefined> =>
      new Set([...renderSvg(STANDING, { ...options, background }).matchAll(/data-part="(?:limb-inside|torso-inside)"[^>]* fill="([^"]+)"/g)].map((m) => m[1]));
    expect(papers('#fff4d6')).toEqual(new Set(['#fff4d6']));
    expect(papers('none')).toEqual(new Set(['#ffffff']));
  });
});

test('a line figure has no limb with a shape', () => {
  expect(renderSvg(KNEE_UP, looks('line', 'front'))).toBe(renderSvg(KNEE_UP, { camera: 'front', styleOverride: { figure: { occlusionGap: 0 } } }));
});

test('in a style with a body the bones of the trunk are no marks of their own', () => {
  for (const body of ['solid', 'outline'] as const) {
    const svg = renderSvg(STANDING, looks(body, 'front'));
    for (const bone of ['pelvis', 'spine', 'thorax', 'neck', 'clavicleL', 'hipR']) expect(svg).not.toContain(`data-bone="${bone}"`);
    expect(svg.match(/data-part="torso"/g)).toHaveLength(1);
  }
});

test.each(['front', 'left', 'back', 'top'] as const)('in a line figure the stroke of a foot goes from the ankle to the outer toes, camera %s', (camera) => {
  const options: RenderOptions = { camera, styleOverride: { hand: 0 } };
  const { ctx } = sceneOf(STANDING, options);
  const svg = renderSvg(STANDING, options);
  const skeleton = solvePose(STANDING);
  for (const id of ['footL', 'footR'] as const) {
    const drawn = [...shapeOf(svg, id).matchAll(/[ML]([^A-Z]+)/g)].map(([, at = '']) => at.split(',').map(Number));
    const expected = [skeleton.bones[id].start, bodyPoint(skeleton.bones[id], OUTER_TOES, skeleton.scale)].map(pictureProjector(ctx));
    expect(drawn).toHaveLength(2);
    drawn.flat().forEach((value, i) => expect(value, id).toBeCloseTo(expected.flat()[i] ?? NaN, 2));
  }
});
