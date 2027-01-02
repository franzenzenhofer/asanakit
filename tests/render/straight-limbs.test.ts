/**
 * Where a shoulder or a hip points at the camera its limb begins at the spine (`line-joints.ts`). A limb that is straight stays straight, and
 * no hand, no foot and no bent knee leaves its place.
 */
import { describe, expect, test, vi } from 'vitest';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import { type CameraInput, drawnLandmarks, LANDMARK_IDS, type LandmarkId, type PicturePoint, type PoseSpec, projectLandmarks, type RenderOptions, renderSvg, STYLES } from '@franzenzenhofer/asanakit-engine';
import { breathe } from './breathe.js';
import { drawnSkeleton } from './drawn-skeleton.js';
import { unitsPerStature } from './picture-scale.js';

/** Every asana from every side: a busy computer needs longer than for other tests. */
vi.setConfig({ testTimeout: 180_000 });

const SIZE = 800;
const poses = [...bundledLibrary().poses.values()];
const VIEWS = ['own', 'front', 'back', 'left', 'right', 'three-quarter', 'top'] as const;
const LINES = ['stick', 'blueprint'] as const;
const LIMBS: readonly (readonly [root: LandmarkId, middle: LandmarkId, end: LandmarkId, upper: string, lower: string])[] = [
  ['shoulderL', 'elbowL', 'wristL', 'upperArmL', 'forearmL'], ['shoulderR', 'elbowR', 'wristR', 'upperArmR', 'forearmR'],
  ['hipJointL', 'kneeL', 'ankleL', 'thighL', 'shinL'], ['hipJointR', 'kneeR', 'ankleR', 'thighR', 'shinR'],
];

type Places = Readonly<Record<LandmarkId, PicturePoint>>;
interface Picture {
  readonly pose: PoseSpec;
  readonly options: RenderOptions;
  readonly is: Places;
  readonly drawn: Places;
  /** Of a line, in the units of the picture. */
  readonly width: number;
}

const far = (a: PicturePoint, b: PicturePoint): number => Math.hypot(b.x - a.x, b.y - a.y);

/** In degrees: 0 for a limb that is straight in the picture. */
const bendOf = (places: Places, [root, middle, end]: (typeof LIMBS)[number]): number => {
  const [a, b, c] = [places[root], places[middle], places[end]];
  const [ux, uy, vx, vy] = [b.x - a.x, b.y - a.y, c.x - b.x, c.y - b.y];
  return Math.abs((Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy) * 180) / Math.PI);
};

/** The width of a line on the paper, in statures: a pen leaves three quarters of what it is asked for. */
const inkOf = (style: (typeof LINES)[number]): number => STYLES[style].figure.strokeWidth * (STYLES[style].hand > 0 ? 0.75 : 1);

const pictureOf = (written: PoseSpec, style: (typeof LINES)[number], view: (typeof VIEWS)[number]): Picture => {
  const pose = { ...written, props: [], annotations: [] };
  const camera: CameraInput = view === 'own' ? pose.camera : view;
  const options = { style, camera, width: SIZE, height: SIZE } as const;
  const width = inkOf(style) * unitsPerStature(pose, options, drawnSkeleton(pose, style));
  return { pose, options, is: projectLandmarks(pose, options), drawn: drawnLandmarks(pose, options), width };
};

const found = async (view: (typeof VIEWS)[number], look: (picture: Picture) => readonly string[]): Promise<string[]> => {
  const all: string[] = [];
  for (const pose of poses) {
    for (const style of LINES) all.push(...look(pictureOf(pose, style, view)).map((fault) => `${pose.id} ${style} ${fault}`));
    await breathe();
  }
  return all;
};

/** In degrees, in the picture. */
const STRAIGHT = 1;

/** In degrees: one that is just straight may be a hair over it. */
const HAIR = 0.1;

/** One that points at the camera has no direction that anybody sees. */
const isSeen = ({ is, width }: Picture, [root, middle, end]: (typeof LIMBS)[number]): boolean =>
  Math.min(far(is[root], is[middle]), far(is[middle], is[end])) > width;

const bentIn = (picture: Picture): string[] => {
  const { is, drawn } = picture;
  return LIMBS.filter((limb) => isSeen(picture, limb) && bendOf(is, limb) < STRAIGHT && bendOf(drawn, limb) > STRAIGHT + HAIR)
    .map((limb) => `${limb[1]} bends by ${bendOf(drawn, limb).toFixed(1)}`);
};

/** The ends of all limbs, and everything else that is not the beginning or the middle of one. */
const STAYS = LANDMARK_IDS.filter((id) => !LIMBS.some(([root, middle]) => id === root || id === middle));

const awayIn = ({ is, drawn }: Picture): string[] => STAYS.filter((id) => far(is[id], drawn[id]) > 0).map((id) => `${id} is elsewhere`);

/** In degrees. */
const BENT = 45.1;

const liftedIn = ({ is, drawn }: Picture): string[] =>
  LIMBS.filter((limb) => bendOf(is, limb) > BENT && far(is[limb[1]], drawn[limb[1]]) > 1e-6).map(([, middle]) => `${middle} is elsewhere`);

/** The ends of a ruled line without gaps. */
const lineIn = (svg: string, bone: string): PicturePoint[] => {
  const d = new RegExp(`data-bone="${bone}"[^>]* d="([^"]+)"`).exec(svg)?.[1] ?? '';
  return [...d.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map(([, x, y]) => ({ x: Number(x), y: Number(y), depth: 0 }));
};

const unlikeIn = ({ pose, options, drawn }: Picture): string[] => {
  if (options.style !== 'blueprint') return [];
  const svg = renderSvg(pose, { ...options, styleOverride: { figure: { occlusionGap: 0 } } });
  return LIMBS.flatMap(([root, middle, end, upper, lower]) => [[upper, root, middle], [lower, middle, end]] as const).filter(([bone, from, to]) => {
    const [begin, stop] = lineIn(svg, bone);
    return begin === undefined || stop === undefined || far(begin, drawn[from]) > 0.01 || far(stop, drawn[to]) > 0.01;
  }).map(([bone]) => `${bone} is not where it is said to be`);
};

describe.each(VIEWS)('seen from %s', (view) => {
  test('a straight limb is drawn straight', async () => {
    expect(await found(view, bentIn)).toEqual([]);
  });

  test('hands, feet and bent knees stay where they are, and the lines are where `drawnLandmarks` says', async () => {
    expect(await found(view, (picture) => [...awayIn(picture), ...liftedIn(picture), ...unlikeIn(picture)])).toEqual([]);
  });
});
