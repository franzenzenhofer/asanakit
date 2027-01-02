/**
 * Where the grey of a left arm or leg begins on a filled body: at the same place of the limb in every asana and from every side. The ball of
 * the shoulder or the hip has the tone of the trunk, also when the limb lies over the trunk and when it points at the camera.
 */
import { describe, expect, test } from 'vitest';
import { type CameraInput, type LandmarkId, LIMB_RADII, type PoseSpec, projectLandmarks, renderSvg, solvePose, STYLES } from '@franzenzenhofer/asanakit-engine';
import { asanasFor } from '../sample.js';
import { breathe } from './breathe.js';
import { once } from './once.js';
import { pathContours, type Point, windingAt } from './path-points.js';
import { unitsPerStature } from './picture-scale.js';

interface Limb {
  readonly start: number;
  readonly end: number;
  readonly from: LandmarkId;
  readonly to: LandmarkId;
  readonly next: string;
}

const radiiOf = (bone: 'upperArmL' | 'upperArmR' | 'thighL' | 'thighR'): { readonly start: number; readonly end: number } => {
  const radii = LIMB_RADII[bone];
  if (radii === undefined) throw new Error(`No radius for ${bone}`);
  return radii;
};
const LEFT: readonly Limb[] = [
  { ...radiiOf('upperArmL'), from: 'shoulderL', to: 'elbowL', next: 'forearmL' },
  { ...radiiOf('thighL'), from: 'hipJointL', to: 'kneeL', next: 'shinL' },
];
const RIGHT: readonly Limb[] = [
  { ...radiiOf('upperArmR'), from: 'shoulderR', to: 'elbowR', next: 'forearmR' },
  { ...radiiOf('thighR'), from: 'hipJointR', to: 'kneeR', next: 'shinR' },
];

interface Painted {
  readonly name: string;
  readonly contours: readonly (readonly Point[])[];
}

const paintedIn = (svg: string): readonly Painted[] =>
  [...svg.matchAll(/<path data-(?:bone|part)="(\w+)"[^>]* d="([^"]*)"/g)].map(([, name = '', d = '']) => ({ name, contours: pathContours(d).filter((points) => points.length > 0) }));

/** What is seen at a place, or null where it is paper. */
const seenAt = (painted: readonly Painted[], place: Point): string | null => painted.findLast(({ contours }) => windingAt(contours, place) !== 0)?.name ?? null;

/** A limb in the picture: its joint, its direction, its length and the radii of its two balls. */
interface Seen {
  readonly limb: Limb;
  readonly joint: Point;
  readonly along: Point;
  readonly length: number;
  readonly radius: number;
  readonly endRadius: number;
}

interface Picture {
  readonly painted: readonly Painted[];
  readonly gap: number;
  readonly seen: (limb: Limb) => Seen;
}

const pictureOf = once((pose: PoseSpec, camera: CameraInput): Picture => {
  const options = { style: 'solid', camera, skeleton: solvePose(pose) } as const;
  const bare = { ...pose, props: [], annotations: [] };
  const [places, unit] = [projectLandmarks(bare, options), unitsPerStature(bare, options, options.skeleton)];
  return {
    painted: paintedIn(renderSvg(bare, options)),
    gap: STYLES.solid.figure.occlusionGap * unit,
    seen: (limb) => {
      const [from, to] = [places[limb.from], places[limb.to]];
      const length = Math.hypot(to.x - from.x, to.y - from.y);
      return { limb, joint: [from.x, from.y], along: [(to.x - from.x) / length, (to.y - from.y) / length], length, radius: limb.start * unit, endRadius: limb.end * unit };
    },
  };
});

/** So many radii along the limb from its joint, and so many across it. */
const placeOn = ({ joint, along, radius }: Seen, [out, across]: Point): Point =>
  [joint[0] + radius * (along[0] * out - along[1] * across), joint[1] + radius * (along[1] * out + along[0] * across)];

const BALL: readonly Point[] = [-0.8, -0.4, 0, 0.4, 0.9].flatMap((out) => [-0.8, -0.4, 0, 0.4, 0.8].map((across): Point => [out, across])).filter(([out, across]) => Math.hypot(out, across) < 0.93);
const BEYOND: readonly Point[] = [[1.1, -0.5], [1.1, 0], [1.1, 0.5]];

/** The ball with grey of its limb in it, and the trunk where the grey should have begun. */
const wrongTones = (pose: PoseSpec, camera: CameraInput): string[] => {
  const { painted, seen } = pictureOf(pose, camera);
  return LEFT.map(seen).flatMap((one) => {
    const name = `${pose.id} ${one.limb.from} from ${JSON.stringify(camera)}`;
    const own = one.limb.from === 'shoulderL' ? 'upperArmL' : 'thighL';
    const greys = BALL.filter((at) => seenAt(painted, placeOn(one, at)) === own).length;
    const isShort = one.length + one.endRadius < 2 * one.radius;
    const late = isShort ? 0 : BEYOND.filter((at) => seenAt(painted, placeOn(one, at)) === `${own}Cap`).length;
    return [...(greys > 0 ? [`${name}: ${greys} grey in the joint`] : []), ...(late > 0 ? [`${name}: ${late} without its grey`] : [])];
  });
};

/** In how many directions round an elbow or a knee the trunk comes right up to what grows out of a limb that points at the camera. What lies before them both may hide the gap. */
const brokenRings = (pose: PoseSpec, camera: CameraInput): string[] => {
  const { painted, gap, seen } = pictureOf(pose, camera);
  return RIGHT.map(seen).filter(({ length, radius }) => length < 0.9 * radius).flatMap(({ limb, joint, along, length, endRadius }) => {
    const order = painted.map(({ name }) => name);
    const own = limb.from === 'shoulderR' ? 'upperArmR' : 'thighR';
    if (order.indexOf(limb.next) < Math.max(order.indexOf('torso'), order.indexOf(own))) return [];
    const behind = new Set(order.slice(0, order.indexOf(limb.next)));
    const isBodyAt = (place: Point): boolean => ['torso', 'upperArmR', 'thighR'].some((part) => behind.has(part) && seenAt(painted, place) === part);
    const knee: Point = [joint[0] + along[0] * length, joint[1] + along[1] * length];
    const close = Array.from({ length: 24 }, (_, i) => (i * Math.PI) / 12)
      .filter((turn) => isBodyAt([knee[0] + (endRadius + gap / 2) * Math.cos(turn), knee[1] + (endRadius + gap / 2) * Math.sin(turn)])).length;
    return close > 0 ? [`${pose.id} ${limb.next} from ${JSON.stringify(camera)}: ${close} of 24 closed`] : [];
  });
};

/** Beside the ball, and not as far out as a straight cut across the limb. */
const CORNERS: readonly Point[] = [[0.95, 0.8], [0.95, -0.8]];

/** A limb with a black corner beside the ball out of which it grows, as a straight cut across it leaves one. */
const blackCorners = (pose: PoseSpec, camera: CameraInput): string[] => {
  const { painted, seen } = pictureOf(pose, camera);
  return LEFT.map(seen).flatMap((one) => {
    const own = one.limb.from === 'shoulderL' ? 'upperArmL' : 'thighL';
    if (one.length + one.endRadius < 2 * one.radius) return [];
    const count = CORNERS.filter((at) => seenAt(painted, placeOn(one, at)) === `${own}Cap`).length;
    return count > 0 ? [`${pose.id} ${own} from ${JSON.stringify(camera)}: ${count}`] : [];
  });
};

/** Places just outside a ball that lies over the trunk, each with one inside it and one on its rim. */
const OVER_ITS_RIM: readonly (readonly [outside: Point, inside: Point, rim: Point])[] = Array.from({ length: 24 }, (_, i) => {
  const turn = (i * Math.PI) / 12;
  const at = (radius: number): Point => [radius * Math.cos(turn), radius * Math.sin(turn)];
  return [at(1.04), at(0.85), at(0.998)];
});

/** A ball that only touches the trunk round it. In a small picture the paper shines through between two edges that touch. */
const seams = (pose: PoseSpec, camera: CameraInput): string[] => {
  const { painted, seen } = pictureOf(pose, camera);
  const order = painted.map(({ name }) => name);
  const isIn = (name: string, place: Point): boolean => windingAt(painted[order.indexOf(name)]?.contours ?? [], place) !== 0;
  return LEFT.map(seen).flatMap((one) => {
    const own = one.limb.from === 'shoulderL' ? 'upperArmL' : 'thighL';
    if (order.indexOf(own) < order.indexOf('torso')) return [];
    const count = OVER_ITS_RIM.filter(([outside, inside, rim]) => seenAt(painted, placeOn(one, outside)) === 'torso'
      && seenAt(painted, placeOn(one, inside)) === `${own}Cap` && !isIn('torso', placeOn(one, rim)) && !isIn(own, placeOn(one, rim))).length;
    return count > 0 ? [`${pose.id} ${own} from ${JSON.stringify(camera)}: ${count}`] : [];
  });
};

/** A limb of which nothing is drawn but corners beside its ball. They are specks of its tone that hang on nothing. */
const loneCorners = (pose: PoseSpec, camera: CameraInput): string[] => {
  const { painted, seen } = pictureOf(pose, camera);
  return LEFT.map(seen).flatMap((one) => {
    const { joint, along, radius } = one;
    const own = one.limb.from === 'shoulderL' ? 'upperArmL' : 'thighL';
    const ways = painted.filter(({ name }) => name === own).flatMap(({ contours }) => contours.flat())
      .map(([x, y]) => ((x - joint[0]) * along[0] + (y - joint[1]) * along[1]) / radius);
    return ways.length > 0 && Math.max(...ways) < 1.05 ? [`${pose.id} ${own} from ${JSON.stringify(camera)}`] : [];
  });
};

/** In the middle of a limb over the trunk, past the place where its grey begins. */
const MIDDLE: readonly Point[] = [1.3, 1.5, 1.7].map((out): Point => [out, 0]);

/** A trunk that goes on under the grey of a limb too. Where the limb has a gap for a hand before it, black would show in the gap. */
const trunksUnderGrey = (pose: PoseSpec, camera: CameraInput): string[] => {
  const { painted, seen } = pictureOf(pose, camera);
  const order = painted.map(({ name }) => name);
  const trunk = painted[order.indexOf('torso')]?.contours ?? [];
  return LEFT.map(seen).flatMap((one) => {
    const own = one.limb.from === 'shoulderL' ? 'upperArmL' : 'thighL';
    if (order.indexOf(own) < order.indexOf('torso') || one.length < 2 * one.radius) return [];
    const count = MIDDLE.filter((at) => seenAt(painted, placeOn(one, at)) === own && windingAt(trunk, placeOn(one, at)) !== 0).length;
    return count > 0 ? [`${pose.id} ${own} from ${JSON.stringify(camera)}: ${count}`] : [];
  });
};

/**
 * Ardha Salabhasana: the gap is whole, it has a bend here and the place lies on its edge.
 */
const KNOWN: readonly string[] = ['ardha-salabhasana forearmR from "back": 1 of 24 closed'];

const poses = asanasFor(import.meta.url, KNOWN);
const CAMERAS = ['its own camera', 'front', 'back', 'side', 'top'] as const;

const foundFrom = async (camera: (typeof CAMERAS)[number], look: typeof wrongTones): Promise<string[]> => {
  const found: string[] = [];
  for (const pose of poses) {
    found.push(...look(pose, camera === 'its own camera' ? pose.camera : camera));
    await breathe();
  }
  return found.filter((fault) => !KNOWN.includes(fault));
};

describe.each(CAMERAS)('seen from %s', (camera) => {
  test('the ball of a shoulder or a hip is the trunk, and right after it the limb has its grey', async () => {
    expect(await foundFrom(camera, wrongTones)).toEqual([]);
  });

  test('a limb has no black corner beside the ball out of which it grows', async () => {
    expect(await foundFrom(camera, blackCorners)).toEqual([]);
  });

  test('the trunk goes on under the ball of a limb that lies over it', async () => {
    expect(await foundFrom(camera, seams)).toEqual([]);
  });

  test('a limb of which only corners beside its ball would be seen is not drawn', async () => {
    expect(await foundFrom(camera, loneCorners)).toEqual([]);
  });

  test('the trunk ends where the grey of a limb over it begins', async () => {
    expect(await foundFrom(camera, trunksUnderGrey)).toEqual([]);
  });

  test('what grows out of a limb that points at the camera has one whole gap round its beginning', async () => {
    expect(await foundFrom(camera, brokenRings)).toEqual([]);
  });
});
