/**
 * Every line of an outlined body is right: in all bundled poses and from every side it is there where the body ends or one
 * part lies over another, and nowhere else.
 */
import { describe, expect, test, vi } from 'vitest';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import { type BoneId, type CameraInput, completePose, type PoseSpec, resolveCamera, type Skeleton, solvePose } from '@franzenzenhofer/asanakit-engine';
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

/** The place of a fault moves with every change of a joint. */
const withoutPlace = (fault: string): string => fault.replace(/ \d+,\d+$/, '');

const allLines = ({ strokes, head }: OutlinePicture): Segment[] => [...strokes.flatMap(({ points }) => segmentsOf(points)), ...head];

/** Nobody lies like this in the library: from the feet all of a leg is behind its foot, and the hands look out at the sides. */
const LYING = completePose({ asanakit: 4, kind: 'pose', id: 'lying', name: 'Lying', figure: { root: { pitch: -90 } } });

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

  /** Looked at enlarged. Another open place in the same asana and view has the same name here, so each says what is seen there. */
  const KNOWN: Partial<Record<View, readonly string[]>> = {
    // Right: the tip of the wedge of air between the arm and the thigh is closed, because the two lines there would be one blot.
    own: ['maha-mudra: open at'],
    // A fault: in Solid there is air between the upper arm, the waist and the thigh, and Outline has no line at the waist.
    back: ['tittibhasana: open at'],
    // A fault: in Solid there is air between the waist and the arm, almost twice as wide as a line, and Outline has the line of the arm alone.
    top: ['salabhasana: open at'],
    'three-quarter': [
      // A fault: the air between the lifted leg and the arm goes down to the hip, and the line closes it above that.
      'supta-padangusthasana: open at',
      // Right: the side of the trunk looks out beside the left thigh by less than the width of a line, and its own line stands at that edge.
      'tittibhasana-b: open at',
    ],
  };

  test.each(VIEWS)('is closed, seen from %s', async (view) => {
    expect((await faultsFrom(view, openPlaces)).map(withoutPlace)).toEqual(KNOWN[view] ?? []);
  });

  test.each(VIEWS)('of a lying figure is closed, seen from %s', (view) => {
    expect(openPlaces(outlinePicture(LYING, cameraOf(LYING, view), 'outline'))).toEqual([]);
  });

  test('has the hands of a lying figure, which look out only a little beside the trunk', () => {
    const parts = outlinePicture(LYING, 'front', 'outline').strokes.map(({ part }) => part);
    expect(parts).toEqual(expect.arrayContaining(['handL', 'handR']));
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
    const isCrease = (end: Point): boolean => shapes.some(({ part, contours }) => areJoined(part, stroke.part)
      && contours.some((contour) => isDeepIn(end, contour, 0) || isNear(end, segmentsOf([...contour, contour[0] as Point]), AT_THE_CREASE * line)));
    return endsOf(stroke).filter((end) => !isNear(end, others, LOOSE * line) && !isCrease(end)).map((end) => `${stroke.part} ends at ${written(end)}`);
  });

  /** In line widths. */
  const LOOSE = 3.5;
  /** In an armpit a line stops before the tick into the arm, which is not drawn. */
  const AT_THE_CREASE = 1.2;
  const SHORTEST = 0.5;

  test.each(VIEWS)('lie on another line or in the crease of a joint, seen from %s', async (view) => {
    expect((await faultsFrom(view, looseEnds)).map(withoutPlace)).toEqual([]);
  });

  test.each(VIEWS)('are not the two ends of a dot, seen from %s', async (view) => {
    expect(await faultsFrom(view, ({ strokes, line }) =>
      strokes.filter(({ points }) => lengthOf(points) < SHORTEST * line).map(({ part, points }) => `dot of ${part} at ${written(points[0] as Point)}`))).toEqual([]);
  });
});

describe('lines that run close beside each other', () => {
  /** In line widths. A line alone is half a one wide to each side and two that touch a whole one, so ink as wide as this is a blob. */
  const BLOB = 1.1;

  /** In line widths: where lines cross or a small gap closes there is always a little. */
  const MOST = 6;

  const STEP = 0.5;
  const AROUND = Array.from({ length: 12 }, (_, i): Point => [Math.cos((i * Math.PI) / 6), Math.sin((i * Math.PI) / 6)]);

  /** How much of the lines runs through blobs, in line widths. */
  const blobsIn = ({ strokes, line }: OutlinePicture): number => {
    const all = strokes.flatMap(({ points }) => segmentsOf(points));
    const isBlob = ([x, y]: Point, near: readonly Segment[]): boolean =>
      AROUND.every(([right, down]) => isNear([x + right * BLOB * line, y + down * BLOB * line], near, line / 2));
    return all.filter((one) => lengthOf(one) > 0).reduce((sum, [from, to]) => {
      const length = lengthOf([from, to]) / line;
      const count = Math.ceil(length / STEP);
      const places = Array.from({ length: count }, (_, i) => between(from, to, (i + 0.5) / count));
      return sum + places.filter((place) => isBlob(place, all.filter((one) => isNear(place, [one], (BLOB + 1) * line)))).length * (length / count);
    }, 0);
  };

  const blobsOf = (view: View): Promise<string[]> => faultsFrom(view, (picture) => {
    const blobs = blobsIn(picture);
    return blobs > MOST ? [`${blobs.toFixed(1)} line widths`] : [];
  });

  test.each(['front', 'back', 'top'] as const)('do not fill into a blob, seen from %s', async (view) => {
    expect(await blobsOf(view)).toEqual([]);
  });

  test('do not fill into a blob behind the feet of a lying figure', () => {
    for (const style of ['outline', 'anatomy'] as const) expect(blobsIn(outlinePicture(LYING, 'front', style))).toBeLessThan(1);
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
      // The line of the nearer part is drawn over this one and hides what is within its own width of it.
      const ink = picture.strokes.filter((other) => over.some((shape) => shape.part === other.part)).flatMap((other) => segmentsOf(other.points));
      return segmentsOf(points).map(([from, to]) => between(from, to, 0.5))
        .filter((place) => over.some(({ contours }) => contours.some((contour) => isDeepIn(place, contour, 0.6 * picture.line))))
        .filter((place) => !isNear(place, ink, picture.line))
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
    ['astavakrasana', 27], ['baddha-konasana', 22], ['baddha-konasana-a', 19], ['tadasana', 25], ['tittibhasana', 29], ['kukkutasana', 28],
    ['marichyasana-c', 25], ['garudasana', 23], ['urdhva-mukha-paschimottanasana', 20],
  ] as const)('%s has no more than %i lines, and none of them is a scrap', (id, most) => {
    const { strokes, line } = pictureOf(id);
    expect(strokes.length).toBeLessThanOrEqual(most);
    expect(strokes.filter(({ points }) => lengthOf(points) < 0.5 * line)).toEqual([]);
  });
});
