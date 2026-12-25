/** The arms and legs of the styles with a body, measured in the drawing. */
import { describe, expect, test } from 'vitest';
import type { CameraInput } from '../../core/camera.js';
import { LIMB_RADII } from '../../core/body.js';
import type { BoneId } from '../../core/types.js';
import { parsePose, type PoseSpec } from '../../format/index.js';
import { projectLandmarks, renderSvg, type RenderOptions } from '../index.js';
import { sceneOf } from '../scene.js';
import type { Style } from '../styles.js';

const poseWith = (figure: string): PoseSpec =>
  parsePose(`asanakit: 3\nkind: pose\nid: t\nname: T\nfigure:\n${figure}`, 't.pose.yaml');

const STANDING = poseWith('  joints: {}\n');
const KNEE_UP = poseWith('  aim:\n    thighL: { azimuth: 0, elevation: 0 }\n    shinL: { azimuth: 0, elevation: -90 }\n');

type BodyMode = Style['figure']['body'];
const looks = (body: BodyMode, camera: CameraInput): RenderOptions => ({ camera, styleOverride: { figure: { body } } });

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
  const CHAINS = [['upperArm', 'forearm', 'hand'], ['thigh', 'shin', 'foot']] as const;

  test.each(['L', 'R'] as const)('segments that meet are equally thick at their joint, side %s', (side) => {
    for (const chain of CHAINS) {
      chain.slice(1).forEach((bone, i) => {
        const upper = LIMB_RADII[`${chain[i] as (typeof chain)[number]}${side}`];
        expect(LIMB_RADII[`${bone}${side}`]?.start, bone).toBe(upper?.end);
      });
    }
  });
});

describe.each(['solid', 'outline'] as const)('limbs, %s', (body) => {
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
      // At the trunk an outline is open: the round of the shoulder and the hip belongs to the trunk.
      if (!path.endsWith('Z')) {
        expect(['upperArmL', 'upperArmR', 'thighL', 'thighR']).toContain(bone);
        expect(radii, `${bone}, tip`).toHaveLength(2);
        expect(radii[0], `${bone}, tip`).toBeCloseTo(end * scale, 2);
        continue;
      }
      if (radii.length === 2) {
        expect(radii[0], bone).toBeCloseTo(Math.max(start, end) * scale, 2);
        continue;
      }
      expect(radii[0], `${bone}, tip`).toBeCloseTo(end * scale, 2);
      expect(radii[2], `${bone}, start`).toBeCloseTo(start * scale, 2);
    }
  });

  test('from the front the two sides mirror each other', () => {
    const svg = renderSvg(STANDING, { ...looks(body, 'front'), width: 600 });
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

  test('left and right keep their tones', () => {
    const svg = renderSvg(STANDING, looks(body, 'front'));
    expect(tagOf(svg, 'shinL')).toMatch(/data-side="left".*"#6b6b6b"/);
    expect(tagOf(svg, 'shinR')).toMatch(/data-side="right".*"#111111"/);
  });
});

describe('an outline', () => {
  const options = looks('outline', 'side');
  const openings = (svg: string): number => [...svg.matchAll(/data-part="joint-opening"/g)].length;

  test('is open at every joint inside a limb, from both segments', () => {
    // Two joints in each of four limbs, and the trunk is open once for each limb.
    expect(openings(renderSvg(STANDING, options))).toBe(2 * 2 * 4 + 4);
  });

  test('is laid on the colour of the picture, and stays opaque in a picture without a background', () => {
    const papers = (background: string): Set<string | undefined> =>
      new Set([...renderSvg(STANDING, { ...options, background }).matchAll(/data-part="(?:limb-inside|torso-inside|joint-opening)"[^>]* fill="([^"]+)"/g)].map((m) => m[1]));
    expect(papers('#fff4d6')).toEqual(new Set(['#fff4d6']));
    expect(papers('none')).toEqual(new Set(['#ffffff']));
  });

  test('a filled limb needs no opening', () => {
    expect(openings(renderSvg(STANDING, looks('solid', 'side')))).toBe(0);
  });
});

test('a line figure has no limb with a shape', () => {
  expect(renderSvg(KNEE_UP, looks('line', 'front'))).toBe(renderSvg(KNEE_UP, { camera: 'front' }));
});

test('in a style with a body the bones of the trunk are no marks of their own', () => {
  for (const body of ['solid', 'outline'] as const) {
    const svg = renderSvg(STANDING, looks(body, 'front'));
    for (const bone of ['pelvis', 'spine', 'thorax', 'neck', 'clavicleL', 'hipR']) expect(svg).not.toContain(`data-bone="${bone}"`);
    expect(svg.match(/data-part="torso"/g)).toHaveLength(1);
  }
});
