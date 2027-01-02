/**
 * Where one part of the body runs in front of another, the one behind is interrupted. The rule itself is tested with bare
 * lines (packages/engine/src/render/gaps.test.ts); here it is looked at in the figures.
 */
import { PNG } from 'pngjs';
import { describe, expect, test } from 'vitest';
import { bundledLibrary, renderPng } from '@franzenzenhofer/asanakit';
import {
  type CameraInput, mirrorPose, parsePose, type PoseSpec, projectLandmarks, renderSvg, type RenderOptions,
  type Skeleton, solvePose, STYLE_IDS, STYLES,
} from '@franzenzenhofer/asanakit-engine';
import { breathe, foundIn } from './breathe.js';
import { nudged } from './nudged.js';

const library = bundledLibrary();
const bundled = (id: string): PoseSpec => {
  const pose = library.poses.get(id);
  if (pose === undefined) throw new Error(`The bundled library has no pose "${id}"`);
  return pose;
};

/** How many pieces each bone of a line figure is drawn in. */
const piecesOf = (svg: string): ReadonlyMap<string, number> =>
  new Map([...svg.matchAll(/<path data-bone="(\w+)"[^>]* d="([^"]+)"/g)].map(([, bone = '', d = '']) => [bone, d.split('M').length - 1]));

/** The bones that are drawn in more than one piece or end before their joint. */
const cutBones = (pose: PoseSpec, options: RenderOptions): string[] => {
  const paths = (occlusionGap: number): ReadonlyMap<string, string> =>
    new Map([...renderSvg(pose, { ...options, styleOverride: { ...options.styleOverride, figure: { occlusionGap } } })
      .matchAll(/<path data-bone="(\w+)"[^>]* d="([^"]+)"/g)].map(([, bone = '', d = '']) => [bone, d]));
  const whole = paths(0);
  return [...paths(0.01)].filter(([bone, d]) => whole.get(bone) !== d).map(([bone]) => bone).sort();
};

/** The right arm lies across the chest, a hand's breadth in front of it. */
const ACROSS = parsePose(
  'asanakit: 4\nkind: pose\nid: t\nname: T\nfigure: { aim: { upperArmR: { azimuth: 0, elevation: -35 }, forearmR: { azimuth: 90, elevation: -10 } } }\n',
);
const LINE_STYLES = STYLE_IDS.filter((style) => STYLES[style].figure.body === 'line');
const CAMERAS: readonly CameraInput[] = ['front', 'back', 'left', 'right', 'side', 'three-quarter', 'top'];

/** Most seats are seen from here, whatever camera the library gives them. */
const FROM_ABOVE: CameraInput = { azimuth: 0, elevation: 30 };

describe('a line figure', () => {
  test('the trunk has a gap where an arm runs in front of it, and from behind the arm has it', () => {
    const [front, back] = [cutBones(ACROSS, { camera: 'front' }), cutBones(ACROSS, { camera: 'back' })];
    expect(front).toContain('spine');
    // Its hand is before the left arm too.
    for (const bone of front) expect(['spine', 'thorax', 'upperArmL', 'forearmL']).toContain(bone);
    expect(back.length).toBeGreaterThan(0);
    for (const bone of back) expect(['upperArmR', 'forearmR', 'handR']).toContain(bone);
  });

  test.each(['tadasana', 'virabhadrasana-b', 'urdhva-hastasana'])('%s from the front has joints and no crossings, so it has no gap', (id) => {
    expect(cutBones(bundled(id), { camera: 'front' })).toEqual([]);
  });

  test('a bone is never gone', async () => {
    for (const pose of library.poses.values()) {
      await breathe();
      for (const camera of CAMERAS) {
        const pieces = [...piecesOf(renderSvg(pose, { camera, styleOverride: { hand: 0 } }))];
        expect(pieces.filter(([, count]) => count < 1), `${pose.id} from ${JSON.stringify(camera)}`).toEqual([]);
      }
    }
  });

  /** The gaps in a ruled line, from the middle of one end to that of the other, and how much of the bone they leave. */
  const gapsIn = (d: string, whole: string): { readonly longest: number; readonly left: number } => {
    const ends = (path: string): number[][] => [...path.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map(([, x, y]) => [Number(x), Number(y)]);
    const far = ([a = 0, b = 0]: readonly number[], [x = 0, y = 0]: readonly number[]): number => Math.hypot(x - a, y - b);
    const [points, [from = [], to = []]] = [ends(d), ends(whole)];
    const all = [from, ...points, to];
    const gaps = all.flatMap((point, i) => (i % 2 === 0 ? [far(point, all[i + 1] ?? point)] : []));
    return { longest: Math.max(...gaps), left: 1 - gaps.reduce((sum, gap) => sum + gap, 0) / far(from, to) };
  };

  test.each(CAMERAS)('no gap is much longer than the line in front is wide, and half of every bone is left, seen from %j', async (camera) => {
    const wrong: string[] = [];
    for (const pose of library.poses.values()) {
      await breathe();
      const pathsWith = (figure: { occlusionGap?: number }): Map<string, string> =>
        new Map([...renderSvg(pose, { camera, style: 'blueprint', styleOverride: { figure } }).matchAll(/<path data-bone="(\w+)"[^>]* d="([^"]+)"[^>]*stroke-width/g)].map(([, bone = '', d = '']) => [bone, d]));
      const whole = pathsWith({ occlusionGap: 0 });
      const width = Number(/<path data-bone="thighL"[^>]*stroke-width="([\d.]+)"/.exec(renderSvg(pose, { camera, style: 'blueprint' }))?.[1]);
      for (const [bone, d] of pathsWith({})) {
        if (d === whole.get(bone)) continue;
        const { longest, left } = gapsIn(d, whole.get(bone) as string);
        // Straight across it is 3: the line in front, twice the paper, which is half a line here, and two round ends. What would be
        // left at a joint and is less than half a width goes too.
        if (longest > 5.5 * width || left < 0.45) wrong.push(`${pose.id} ${bone}: ${longest / width} widths, ${left} left`);
      }
    }
    expect(wrong).toEqual([]);
  });

  test.each<[string, CameraInput]>([
    ['padmasana', FROM_ABOVE], ['garbha-pindasana', FROM_ABOVE], ['baddha-padmasana', 'three-quarter'], ['garudasana', 'three-quarter'],
    ['paschimottanasana-b', { azimuth: -60, elevation: 30 }],
  ])('%s, seen from %j, loses less than a hundredth of its ink at each bone that is cut', (id, camera) => {
    const pose = { ...bundled(id), props: [] };
    const inkWith = (figure: { occlusionGap?: number }): number => {
      const isInk = inked(pose, { camera, styleOverride: { figure } });
      return Array.from({ length: SIZE ** 2 }, (_, i) => isInk(i % SIZE, Math.floor(i / SIZE))).filter(Boolean).length;
    };
    expect(cutBones(pose, { camera }).length).toBeGreaterThan(0);
    expect(1 - inkWith({}) / inkWith({ occlusionGap: 0 })).toBeLessThan(0.01 * cutBones(pose, { camera }).length);
  });

  test('nothing is laid over the line behind: on another ground and without one the marks are the same', () => {
    const marks = (background: string): string[] =>
      [...renderSvg(ACROSS, { background, camera: 'front' }).matchAll(/<path data-bone=[^>]*>/g)].map(([mark]) => mark);
    expect(marks('none')).toEqual(marks('#ffffff'));
    expect(marks('#ffeecc')).toEqual(marks('#ffffff'));
    const fills = [...renderSvg(ACROSS, { background: '#ffeecc', camera: 'front' }).matchAll(/<(\w+)[^>]*(?:data-layer|data-part)="([\w-]+)"[^>]*fill="#ffeecc"/g)];
    // The head is open, so its inside is the ground too. It hides the neck and no line of a limb.
    expect(fills.map(([, , layer]) => layer)).toEqual(['background', 'head']);
  });
});

test.each(CAMERAS)('a millionth of the body height never opens or closes a gap, in any bundled pose, seen from %j', async (camera) => {
  const pieces = (pose: PoseSpec, skeleton: Skeleton): string =>
    JSON.stringify([...piecesOf(renderSvg(pose, { camera, skeleton, styleOverride: { hand: 0 } }))].sort());
  const changed = await foundIn(library.poses.values(), (pose) => {
    const skeleton = solvePose(pose);
    return pieces(pose, nudged(skeleton)) !== pieces(pose, skeleton);
  });
  expect(changed.map(({ id }) => id)).toEqual([]);
});

test.each(LINE_STYLES)('in style %s a thicker or thinner pen leaves every gap at its crossing', async (style) => {
  const { strokeWidth } = STYLES[style].figure;
  const piecesWith = (pose: PoseSpec, skeleton: Skeleton, times: number): string =>
    JSON.stringify([...piecesOf(renderSvg(pose, { style, skeleton, styleOverride: { figure: { strokeWidth: strokeWidth * times } } }))]);
  const changed = await foundIn(library.poses.values(), (pose) => {
    const skeleton = solvePose(pose);
    const own = piecesWith(pose, skeleton, 1);
    return [0.5, 2, 4].some((times) => piecesWith(pose, skeleton, times) !== own);
  });
  expect(changed.map(({ id }) => id)).toEqual([]);
});

const SIZE = 500;
const inked = (pose: PoseSpec, options: RenderOptions): ((x: number, y: number) => boolean) => {
  const { data } = PNG.sync.read(renderPng(renderSvg({ ...pose, props: [], annotations: [] }, { ...options, width: SIZE, height: SIZE })));
  return (x, y) => (data[(y * SIZE + x) * 4] ?? 255) < 200;
};

const TWISTED = ['marichyasana-c', 'ardha-matsyendrasana', 'garudasana', 'gomukhasana', 'parivrtta-trikonasana'];

describe('a mirrored pose has mirrored gaps', () => {
  const otherSide = (bone: string): string => bone.replace(/[LR]$/, (side) => (side === 'L' ? 'R' : 'L'));

  test.each(TWISTED)('%s, as lines', (id) => {
    const pose = bundled(id);
    const mirrored = cutBones(mirrorPose(pose), { camera: 'front', styleOverride: { hand: 0 } });
    expect(mirrored).toEqual(cutBones(pose, { camera: 'front', styleOverride: { hand: 0 } }).map(otherSide).sort());
  });

  test.each(TWISTED)('%s, filled', (id) => {
    const pose = bundled(id);
    // In one tone: the trunk has that of the right side, and parts of two tones have no gap between them.
    const options = { style: 'solid', camera: 'front', styleOverride: { figure: { strokeLeft: STYLES.solid.figure.stroke } } } as const;
    const [own, other] = [inked(pose, options), inked(mirrorPose(pose), options)];
    let different = 0;
    for (let y = 0; y < SIZE; y += 1) for (let x = 0; x < SIZE; x += 1) if (own(x, y) !== other(SIZE - 1 - x, y)) different += 1;
    // The edges of the shapes fall between the pixels a little differently.
    expect(different / SIZE ** 2).toBeLessThan(0.002);
  });
});

describe('a filled body', () => {
  /** The stretches of paper on the straight way between two places. */
  const paperBetween = (pose: PoseSpec, camera: CameraInput, [from, to]: readonly [readonly [number, number], readonly [number, number]]): number => {
    const isInk = inked(pose, { style: 'solid', camera });
    const steps = Array.from({ length: 400 }, (_, i) => isInk(Math.round(from[0] + ((to[0] - from[0]) * i) / 399), Math.round(from[1] + ((to[1] - from[1]) * i) / 399)));
    return steps.filter((ink, i) => !ink && steps[i - 1] !== false).length;
  };
  const at = (pose: PoseSpec, camera: CameraInput): ReturnType<typeof projectLandmarks> =>
    projectLandmarks({ ...pose, props: [], annotations: [] }, { style: 'solid', camera, width: SIZE, height: SIZE });

  test('an arm across the chest has paper above and below it', () => {
    const { neckBase, hipCenter } = at(ACROSS, 'front');
    expect(paperBetween(ACROSS, 'front', [[neckBase.x, neckBase.y], [hipCenter.x, hipCenter.y]])).toBe(2);
  });

  test('from the head over the neck to the hips, and down a leg, a standing figure is one shape', () => {
    const pose = bundled('virabhadrasana-b');
    const { headCenter, neckBase, hipCenter } = at(pose, 'front');
    expect(paperBetween(pose, 'front', [[headCenter.x, headCenter.y], [neckBase.x, neckBase.y]])).toBe(0);
    expect(paperBetween(pose, 'front', [[neckBase.x, neckBase.y], [hipCenter.x, hipCenter.y]])).toBe(0);
    const chain = (['hipJointL', 'kneeL', 'ankleL'] as const).map((id) => at(pose, 'front')[id]);
    chain.slice(1).forEach((end, i) => {
      const start = chain[i] as (typeof chain)[number];
      expect(paperBetween(pose, 'front', [[start.x, start.y], [end.x, end.y]])).toBe(0);
    });
  });
});

/**
 * Poses that a wide gap once took to pieces, each from the camera that showed it: how much of the ink may be gone for the gaps, in percent.
 * With a gap of a hundredth of the stature and no end to it at a joint it was up to twice that.
 */
test.each<[string, number, CameraInput]>([
  ['astavakrasana', 6, FROM_ABOVE], ['baddha-konasana', 7, FROM_ABOVE], ['baddha-konasana-a', 6, FROM_ABOVE],
  ['urdhva-padmasana', 6.5, { azimuth: -60, elevation: 30 }], ['janu-sirsasana-a', 7, { azimuth: -60, elevation: 30 }],
  ['supta-baddha-konasana', 1, 'top'], ['parsvottanasana', 8, 'side'],
])('%s, filled, stays a body: no more than %d percent of it is gap, seen from %j', (id, most, camera) => {
  const inkWith = (figure: { occlusionGap?: number }): number => {
    const isInk = inked(bundled(id), { style: 'solid', camera, styleOverride: { figure } });
    return Array.from({ length: SIZE ** 2 }, (_, i) => isInk(i % SIZE, Math.floor(i / SIZE))).filter(Boolean).length;
  };
  expect(100 * (1 - inkWith({}) / inkWith({ occlusionGap: 0 }))).toBeLessThan(most);
});

test('in astavakrasana the arm passes between the legs: from the front a leg interrupts it, from the back it interrupts a leg', () => {
  const pose = bundled('astavakrasana');
  for (const style of ['stick', 'blueprint'] as const) {
    const [front, back] = [cutBones(pose, { style, camera: 'front' }), cutBones(pose, { style, camera: 'back' })];
    expect(front, style).toContain('forearmR');
    expect(front, style).not.toContain('thighL');
    expect(back, style).toContain('thighL');
    expect(back, style).not.toContain('forearmR');
  }
});
