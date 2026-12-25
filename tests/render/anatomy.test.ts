/** What the muscles cover in the picture and what covers them. Where they lie in space: `bellies.test.ts` of the engine. */
import { describe, expect, test } from 'vitest';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import {
  type BoneId, type CameraInput, MUSCLES, type MuscleId, parsePose, type PoseSpec, renderSvg, STYLE_IDS, STYLES,
} from '@franzenzenhofer/asanakit-engine';

const standing = (yaw: number): PoseSpec =>
  parsePose(`asanakit: 3\nkind: pose\nid: standing\nname: Standing\nfigure: { root: { yaw: ${yaw} } }\n`);

interface Look {
  readonly camera: CameraInput;
  readonly farOpacity: number;
}

const anatomySvg = (pose: PoseSpec, { camera, farOpacity }: Look): string =>
  renderSvg(pose, { style: 'anatomy', camera, styleOverride: { hand: 0, figure: { farOpacity } } });

/** Where a mark stands in the file, which is the order of painting. */
const placeOf = (svg: string, mark: string): number => {
  const place = svg.indexOf(mark);
  if (place < 0) throw new Error(`The picture has no ${mark}`);
  return place;
};
const bone = (id: BoneId): string => `data-bone="${id}"`;
const belly = (id: MuscleId, on: BoneId): string => `data-muscle="${id}" data-muscle-bone="${on}"`;
/** 1 shows every bone by itself, 0.45 paints a far limb as one pale piece. */
const FAR_OPACITIES = [1, 0.45];
/** Front and side, and the exact quarters around the figure. */
const CAMERAS: readonly CameraInput[] = ['front', 'side', { azimuth: 90 }, { azimuth: -90 }, 'back'];

const azimuthOf = (camera: CameraInput): number =>
  camera === 'front' ? 0 : camera === 'side' ? -84 : camera === 'back' ? 180 : typeof camera === 'object' ? (camera.azimuth ?? 0) : NaN;

describe.each([0, 90, 180, 270])('a figure turned by %d degrees', (yaw) => {
  test.each(CAMERAS)('from %j a muscle on the far side lies behind its bone', (camera) => {
    /** How much the front of the figure faces the camera: 1 is fully, -1 not at all. */
    const facing = Math.cos(((yaw - azimuthOf(camera)) * Math.PI) / 180);
    for (const farOpacity of FAR_OPACITIES) {
      const svg = anatomySvg(standing(yaw), { camera, farOpacity });
      for (const thigh of ['thighL', 'thighR'] as const) {
        // Beside the bone, neither before nor behind it, both go down first.
        const quadricepsInFront = facing > 1e-6;
        const hamstringsInFront = facing < -1e-6;
        expect(placeOf(svg, belly('quadriceps', thigh)) > placeOf(svg, bone(thigh)), thigh).toBe(quadricepsInFront);
        expect(placeOf(svg, belly('hamstrings', thigh)) > placeOf(svg, bone(thigh)), thigh).toBe(hamstringsInFront);
      }
    }
  });
});

test('from the front the abdominals cover the spine and the spinal erectors are behind it, from the back the reverse', () => {
  const order = (camera: CameraInput): boolean[] => {
    const svg = anatomySvg(standing(0), { camera, farOpacity: 1 });
    const spine = placeOf(svg, bone('spine'));
    return [placeOf(svg, belly('rectusAbdominis', 'spine')) > spine, placeOf(svg, belly('erectorSpinae', 'spine')) > spine];
  };
  expect(order('front')).toEqual([true, false]);
  expect(order('back')).toEqual([false, true]);
});

test('a muscle seen from its end is a disc: all of its line is in one point', () => {
  const pose = parsePose('asanakit: 3\nkind: pose\nid: p\nname: P\nfigure: { joints: { thighL: 90 } }\n');
  const svg = anatomySvg(pose, { camera: 'front', farOpacity: 1 });
  const path = new RegExp(`${belly('hamstrings', 'thighL')}[^>]* d="([^"]+)"`).exec(svg)?.[1] ?? '';
  const points = [...path.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])] as const);
  expect(points).toHaveLength(3);
  expect(points[2]).toEqual(points[0]);
});

describe('which styles show muscles', () => {
  const pose = bundledLibrary().poses.get('virabhadrasana-b') as PoseSpec;

  test.each(STYLE_IDS)('%s: as its tokens say, and always when asked', (style) => {
    expect(renderSvg(pose, { style }).includes('data-muscle=')).toBe(STYLES[style].muscles.show);
    const asked = renderSvg(pose, { style, muscles: true });
    for (const id of Object.keys(MUSCLES)) expect(asked).toContain(`data-muscle="${id}"`);
    expect(renderSvg(pose, { style, muscles: false })).not.toContain('data-muscle=');
  });
});
