/**
 * A line figure can be followed: no crumb of a line between two gaps, no more than two gaps in a bone, no knob of a shoulder or a hip beside the
 * spine, and a head that makes way for the one limb that runs over it. Looked for in every asana, in ruled lines, whose ends can be measured.
 */
import { describe, expect, test, vi } from 'vitest';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import { type CameraInput, type LandmarkId, type PoseSpec, projectLandmarks, renderSvg } from '@franzenzenhofer/asanakit-engine';
import { breathe } from './breathe.js';
import type { Point } from './path-points.js';

/** Every asana from every side: a busy computer needs longer than for other tests. */
vi.setConfig({ testTimeout: 180_000 });

const SIZE = 800;
const poses = [...bundledLibrary().poses.values()];
const VIEWS = ['own', 'front', 'back', 'left', 'right', 'three-quarter', 'top'] as const;

interface Picture {
  readonly pose: PoseSpec;
  readonly svg: string;
  readonly width: number;
  /** Whether the camera stands at the level of the floor. */
  readonly isLevel: boolean;
  /** The places where the pen goes down and up on each bone, from its beginning to its end. */
  readonly lines: ReadonlyMap<string, readonly Point[]>;
  readonly places: ReturnType<typeof projectLandmarks>;
}

const pictureOf = (written: PoseSpec, view: (typeof VIEWS)[number]): Picture => {
  const pose = { ...written, props: [], annotations: [] };
  const camera: CameraInput = view === 'own' ? pose.camera : view;
  const options = { style: 'blueprint', camera, width: SIZE, height: SIZE } as const;
  const svg = renderSvg(pose, options);
  const marks = [...svg.matchAll(/<path data-bone="(\w+)"[^>]* d="([^"]+)"[^>]*stroke-width="([\d.]+)"/g)];
  const isLevel = typeof camera === 'string' ? camera !== 'top' && camera !== 'three-quarter' : (camera?.elevation ?? 0) === 0;
  return {
    pose, svg, isLevel, width: Number(marks[0]?.[3]), places: projectLandmarks(pose, options),
    lines: new Map(marks.map(([, bone = '', d = '']) => [bone, [...d.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map(([, x, y]): Point => [Number(x), Number(y)])])),
  };
};

const far = ([a, b]: Point, [x, y]: Point): number => Math.hypot(x - a, y - b);

/** Pieces between two gaps, without the round end at each side, and bones in more than three pieces. */
const crumbsIn = ({ lines, width }: Picture): string[] => [...lines].flatMap(([bone, ends]) => {
  const inner = ends.slice(2, -2);
  const short = inner.flatMap((end, i) => (i % 2 === 0 ? [far(end, inner[i + 1] as Point)] : [])).filter((length) => length < 2.9 * width);
  return [...short.map((length) => `${bone}: a piece of ${(length / width).toFixed(1)}`), ...(ends.length > 6 ? [`${bone}: ${ends.length / 2} pieces`] : [])];
});

const GIRDLE: readonly (readonly [bone: string, limb: string, from: LandmarkId, to: LandmarkId])[] = [
  ['clavicleL', 'upperArmL', 'chest', 'shoulderL'], ['clavicleR', 'upperArmR', 'chest', 'shoulderR'],
  ['hipL', 'thighL', 'hipCenter', 'hipJointL'], ['hipR', 'thighR', 'hipCenter', 'hipJointR'],
];

/** In widths of a line. A short line that goes down by more, to the lowest place of the body, carries it on the floor and is no knob. */
const CARRIES = 0.9;

const knobsIn = ({ lines, places, width, isLevel }: Picture): string[] => GIRDLE.flatMap(([bone, limb, from, to]) => {
  const [spine, joint] = [places[from], places[to]].map(({ x, y }): Point => [x, y]) as [Point, Point];
  const isKnob = far(spine, joint) < 1.99 * width;
  const isCarrying = isLevel && joint[1] - spine[1] > CARRIES * width && joint[1] > Math.max(...Object.values(places).map(({ y }) => y)) - width;
  if (isKnob && lines.has(bone) && !isCarrying) return [`${bone} is a knob of ${(far(spine, joint) / width).toFixed(1)}`];
  const first = lines.get(limb)?.[0];
  const begins = first === undefined ? Infinity : Math.min(far(first, lines.has(bone) ? joint : spine));
  // A gap may be at the very beginning. Its end is a few widths away.
  return begins > 6 * width ? [`${limb} begins ${(begins / width).toFixed(1)} away from where it should`] : [];
});

const found = async (view: (typeof VIEWS)[number], look: (picture: Picture) => readonly string[]): Promise<string[]> => {
  const all: string[] = [];
  for (const pose of poses) {
    all.push(...look(pictureOf(pose, view)).map((fault) => `${pose.id} ${fault}`));
    await breathe();
  }
  return all;
};

describe.each(VIEWS)('seen from %s', (view) => {
  test('no crumb of a line, and no bone in more than three pieces', async () => {
    expect(await found(view, crumbsIn)).toEqual([]);
  });

  test('no knob beside the spine: the limb begins there', async () => {
    expect(await found(view, knobsIn)).toEqual([]);
  });
});

const rimOf = (id: string, camera?: CameraInput): number => {
  const pose = poses.find((one) => one.id === id) as PoseSpec;
  return (/data-part="head-rim" d="([^"]+)"/.exec(renderSvg(pose, { camera: camera ?? pose.camera }))?.[1] ?? '').split('M').length - 1;
};

describe('the ring of a head', () => {
  test.each(['urdhva-dhanurasana', 'padahastasana', 'parsvottanasana', 'adho-mukha-svanasana'])('makes way for the near limb in %s', (id) => {
    expect(rimOf(id)).toBeGreaterThan(1);
  });

  test.each(['anjaneyasana', 'virabhadrasana-a'])('stays whole in %s, where the arm runs along it', (id) => {
    expect(rimOf(id)).toBe(1);
  });

  test('stays whole in supta-kurmasana, where a foot ends on it beside the middle: the whole side of the head would go', () => {
    expect(rimOf('supta-kurmasana')).toBe(1);
  });

  test('hides the far arm of ardha-baddha-padmottanasana, which begins at the spine and is as far away as before', () => {
    const pose = poses.find(({ id }) => id === 'ardha-baddha-padmottanasana') as PoseSpec;
    const svg = renderSvg(pose, { camera: pose.camera });
    expect(svg.indexOf('data-bone="upperArmL"')).toBeLessThan(svg.indexOf('data-part="head'));
  });

  test('stays whole under both legs of halasana, seen from the back: of a cap and two horns nobody makes a head', () => {
    expect(rimOf('halasana', 'back')).toBe(1);
  });
});
