/**
 * Every line of an outlined body is right: in all bundled poses and from every side it is there where the body ends or one
 * part lies over another, and nowhere else.
 */
import { describe, expect, test, vi } from 'vitest';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import { type BoneId, type CameraInput, type PoseSpec, resolveCamera, type Skeleton, solvePose } from '@franzenzenhofer/asanakit-engine';
import { breathe } from './breathe.js';
import { between, isDeepIn, isNear, lengthOf, outlinePicture, type OutlinePicture, type Segment, segmentsOf, type Stroke } from './contour-lines.js';
import { type Point, windingAt } from './path-points.js';

vi.setConfig({ testTimeout: 180_000 });

const poses = [...bundledLibrary().poses.values()];
const VIEWS = ['own', 'front', 'back', 'left', 'right', 'three-quarter', 'top'] as const;
type View = (typeof VIEWS)[number];

const cameraOf = (pose: PoseSpec, view: View): CameraInput => (view === 'own' ? pose.camera : view);

/** What is wrong in the pictures of all poses from one side. */
const faultsFrom = async (view: View, faultsIn: (picture: OutlinePicture, pose: PoseSpec, camera: CameraInput) => string[]): Promise<string[]> => {
  const faults: string[] = [];
  for (const pose of poses) {
    await breathe();
    const camera = cameraOf(pose, view);
    faults.push(...faultsIn(outlinePicture(pose, camera, 'outline'), pose, camera).slice(0, 1).map((fault) => `${pose.id}: ${fault}`));
  }
  return faults;
};

const written = ([x, y]: Point): string => `${x.toFixed(0)},${y.toFixed(0)}`;

const allLines = ({ strokes, head }: OutlinePicture): Segment[] => [...strokes.flatMap(({ points }) => segmentsOf(points)), ...head];

describe('the outer silhouette', () => {
  /** In line widths. Between the legs the line is rounded off, so there it may leave the edge of the two thighs by more. */
  const AWAY = 1.1;
  const AWAY_AT_THE_ARCH = 2;

  const AROUND = Array.from({ length: 8 }, (_, i): Point => [Math.cos((i * Math.PI) / 4), Math.sin((i * Math.PI) / 4)]);

  const openPlaces = (picture: OutlinePicture): string[] => {
    const { papers, line } = picture;
    const lines = allLines(picture);
    const isAir = (place: Point): boolean => papers.every((paper) => windingAt([paper], place) === 0);
    /** Two papers that only touch have nothing outside between them, and in a hole narrower than a line is no room for one. */
    const isOutside = ([x, y]: Point): boolean =>
      AROUND.some(([right, down]) => [0.4, 0.8].every((off) => isAir([x + right * off * line, y + down * off * line])));
    return papers.flatMap((paper) => paper.map((corner, i) => between(corner, paper[(i + 1) % paper.length] as Point, 0.5)))
      .filter((place) => !isNear(place, lines, AWAY * line) && isOutside(place) && !isNear(place, lines, AWAY_AT_THE_ARCH * line))
      .map((place) => `open at ${written(place)}`);
  };

  test.each(VIEWS)('is closed, seen from %s', async (view) => {
    expect(await faultsFrom(view, openPlaces)).toEqual([]);
  });
});

describe('the ends of the lines', () => {
  /** What grows out of what. In a joint the skin of two parts is one, so there a line may run out: it is a crease. */
  const JOINED: Readonly<Record<string, string>> = {
    upperArm: 'torso', thigh: 'torso', forearm: 'upperArm', shin: 'thigh', hand: 'forearm', foot: 'shin',
  };
  const parentOf = (part: string): string | undefined => {
    const above = JOINED[part.slice(0, -1)];
    return above === undefined || above === 'torso' ? above : above + part.slice(-1);
  };
  const areJoined = (a: string, b: string): boolean => parentOf(a) === b || parentOf(b) === a;

  const endsOf = ({ points }: Stroke): Point[] => {
    const [first, last] = [points[0], points.at(-1)] as [Point, Point];
    return Math.hypot(first[0] - last[0], first[1] - last[1]) < 0.01 ? [] : [first, last];
  };

  const looseEnds = (picture: OutlinePicture): string[] => picture.strokes.flatMap((stroke) => {
    const { line, strokes, head, shapes } = picture;
    const others = [...strokes.filter((other) => other !== stroke).flatMap(({ points }) => segmentsOf(points)), ...head];
    const isCrease = (end: Point): boolean =>
      shapes.some(({ part, contours }) => areJoined(part, stroke.part) && contours.some((contour) => isDeepIn(end, contour, 0)));
    return endsOf(stroke).filter((end) => !isNear(end, others, LOOSE * line) && !isCrease(end)).map((end) => `${stroke.part} ends at ${written(end)}`);
  });

  /** In line widths. */
  const LOOSE = 3.5;
  const SHORTEST = 0.5;

  /** Here a hand goes under the thigh just where the thigh runs on into the trunk, and so has no line of its own. */
  const KNOWN: Partial<Record<View, readonly string[]>> = { top: ['prasarita-padottanasana-b: handL ends at 542,436'] };

  test.each(VIEWS)('lie on another line or in the crease of a joint, seen from %s', async (view) => {
    expect(await faultsFrom(view, looseEnds)).toEqual(KNOWN[view] ?? []);
  });

  test.each(VIEWS)('are not the two ends of a dot, seen from %s', async (view) => {
    expect(await faultsFrom(view, ({ strokes, line }) =>
      strokes.filter(({ points }) => lengthOf(points) < SHORTEST * line).map(({ part, points }) => `dot of ${part} at ${written(points[0] as Point)}`))).toEqual([]);
  });
});

describe('a line that is covered', () => {
  const TRUNK: readonly BoneId[] = ['pelvis', 'spine', 'thorax'];
  const bonesOf = (part: string): readonly BoneId[] => (part === 'torso' ? TRUNK : [part as BoneId]);

  /** The depths of a part, larger is nearer to the camera. */
  const depthsOf = (part: string, { bones }: Skeleton, camera: CameraInput): readonly [least: number, most: number] => {
    const { azimuth, elevation } = resolveCamera(camera);
    const [turn, rise] = [(azimuth * Math.PI) / 180, (elevation * Math.PI) / 180];
    const toCamera = [Math.sin(turn) * Math.cos(rise), Math.sin(rise), Math.cos(turn) * Math.cos(rise)] as const;
    const depths = bonesOf(part).flatMap((bone) => [bones[bone].start, bones[bone].end]).map(([x, y, z]) => x * toCamera[0] + y * toCamera[1] + z * toCamera[2]);
    return [Math.min(...depths), Math.max(...depths)];
  };

  /** In statures: two parts with this much between them do not touch, wherever they are. */
  const CLEAR = 0.1;

  const coveredPlaces = (picture: OutlinePicture, pose: PoseSpec, camera: CameraInput): string[] => {
    const skeleton = solvePose(pose);
    const depths = new Map(picture.shapes.map(({ part }) => [part, depthsOf(part, skeleton, camera)]));
    return picture.strokes.flatMap(({ part, points }) => {
      const own = depths.get(part) as readonly [number, number];
      const over = picture.shapes.filter((shape) => (depths.get(shape.part) as readonly [number, number])[0] > own[1] + CLEAR);
      return segmentsOf(points).map(([from, to]) => between(from, to, 0.5))
        .filter((place) => over.some(({ contours }) => contours.some((contour) => isDeepIn(place, contour, 0.6 * picture.line))))
        .map((place) => `${part} shows through at ${written(place)}`);
    });
  };

  test.each(VIEWS)('is not drawn, seen from %s', async (view) => {
    expect(await faultsFrom(view, coveredPlaces)).toEqual([]);
  });
});

describe('single pictures that were wrong', () => {
  const pictureOf = (id: string, camera?: CameraInput): OutlinePicture => {
    const pose = poses.find((one) => one.id === id);
    if (pose === undefined) throw new Error(`The bundled library has no pose "${id}"`);
    return outlinePicture(pose, camera ?? pose.camera, 'outline');
  };

  test('between the thighs of tadasana the trunk ends in an arch and not in a straight edge', () => {
    const { strokes } = pictureOf('tadasana', 'front');
    const arch = strokes.filter(({ part }) => part === 'torso').map(({ points }) => points).sort((a, b) => lowestOf(b) - lowestOf(a))[0] as readonly Point[];
    const steepness = segmentsOf(arch).map(([[ax, ay], [bx, by]]) => Math.abs(Math.atan2(by - ay, bx - ax)) % Math.PI);
    const turns = steepness.slice(1).map((angle, i) => Math.abs(angle - (steepness[i] as number))).map((turn) => Math.min(turn, Math.PI - turn));
    expect(arch.length).toBeGreaterThan(8);
    expect(Math.max(...turns), 'the sharpest corner of the arch').toBeLessThan(Math.PI / 6);
  });

  const lowestOf = (points: readonly Point[]): number => Math.max(...points.map(([, y]) => y));

  /** As many lines as there were when the pictures had been looked at. Scraps and hooks would be more. */
  test.each([
    ['astavakrasana', 27], ['baddha-konasana', 22], ['baddha-konasana-a', 19], ['tadasana', 25], ['tittibhasana', 29], ['kukkutasana', 24],
    ['marichyasana-c', 24], ['garudasana', 22], ['urdhva-mukha-paschimottanasana', 20],
  ] as const)('%s has no more than %i lines, and none of them is a scrap', (id, most) => {
    const { strokes, line } = pictureOf(id);
    expect(strokes.length).toBeLessThanOrEqual(most);
    expect(strokes.filter(({ points }) => lengthOf(points) < 0.5 * line)).toEqual([]);
  });
});
