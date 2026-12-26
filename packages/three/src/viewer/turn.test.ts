import { Vector3 } from 'three';
import { describe, expect, test } from 'vitest';
import { type CameraAngles, parsePose, solvePose } from '@franzenzenhofer/asanakit-engine';
import { placeCamera } from './orbit.js';
import { createTurntable, type Turntable } from './turn.js';

const FRONT: CameraAngles = { azimuth: 0, elevation: 0, roll: 0 };

/** What a finger does to the controls: it walks the camera around the target. */
const turnByHand = ({ camera, controls }: Turntable, azimuth: number, elevation: number): void => {
  placeCamera(camera, controls.target, { azimuth, elevation });
  controls.update();
};

describe('turning the camera', () => {
  test('by hand says where it is, with the roll it had', () => {
    const heard: CameraAngles[] = [];
    const table = createTurntable({ camera: { azimuth: 10, elevation: 5, roll: 7 }, onTurn: (to) => heard.push(to) });
    turnByHand(table, 40, 20);
    expect(heard).toEqual([{ azimuth: 40, elevation: 20, roll: 7 }]);
    expect(table.angles()).toEqual({ azimuth: 40, elevation: 20, roll: 7 });
  });

  test('by the caller is not told back to the caller', () => {
    const heard: CameraAngles[] = [];
    const table = createTurntable({ camera: FRONT, onTurn: (to) => heard.push(to) });
    table.turnTo({ azimuth: 180, elevation: 90, roll: -15 });
    table.settle();
    expect(heard).toEqual([]);
    expect(table.angles()).toEqual({ azimuth: 180, elevation: 90, roll: -15 });
  });

  test('coming nearer is no turn', () => {
    const heard: CameraAngles[] = [];
    const table = createTurntable({ camera: FRONT, onTurn: (to) => heard.push(to) });
    table.camera.position.sub(table.controls.target).multiplyScalar(0.5).add(table.controls.target);
    table.settle();
    expect(heard).toEqual([]);
  });

  test('is all a finger can do when the caller wants no more, so the figure keeps its size and its place', () => {
    const { controls } = createTurntable({ camera: FRONT, gestures: 'turn' });
    expect([controls.enableRotate, controls.enableZoom, controls.enablePan]).toEqual([true, false, false]);
    const { controls: all } = createTurntable({ camera: FRONT });
    expect([all.enableRotate, all.enableZoom, all.enablePan]).toEqual([true, true, true]);
  });

  test('the end of the turn is told', () => {
    let ends = 0;
    const table = createTurntable({ camera: FRONT, onTurnEnd: () => { ends += 1; } });
    table.controls.dispatchEvent({ type: 'end' });
    expect(ends).toBe(1);
  });
});

test('what the caller moved is settled at once, so the next picture is the last one', () => {
  let changes = 0;
  const table = createTurntable({ camera: FRONT, afterTurn: 'glide' });
  table.controls.addEventListener('change', () => { changes += 1; });
  table.turnTo({ azimuth: 30, elevation: 0, roll: 0 });
  expect(changes).toBe(1);
  table.settle();
  expect(changes).toBe(1);
});

const standing = (scale: number) =>
  solvePose(parsePose(`asanakit: 3\nkind: pose\nid: s\nname: S\nfigure: { root: { scale: ${scale} } }\n`, 's.pose.yaml'));

/** How much of the height of the picture the figure takes: 1 is from its lower to its upper edge. */
const shareOfPicture = ({ camera, settle }: Turntable, { landmarks }: ReturnType<typeof standing>): number => {
  settle();
  camera.updateMatrixWorld(true);
  const heights = [landmarks.headTop, landmarks.toeL].map((point) => new Vector3(...point).project(camera).y);
  return Math.max(...heights.map(Math.abs));
};

/** The hand on the wheel, further than the camera goes. */
const zoom = ({ camera, controls }: Turntable, times: number): void => {
  camera.position.sub(controls.target).multiplyScalar(times).add(controls.target);
  controls.update();
};

describe.each([0.0001, 0.01, 0.1, 1, 10])('a figure of scale %s', (scale) => {
  const figure = standing(scale);

  test('is seen whole and as large as any other when it is centred, and between the nearest and the furthest plane', () => {
    const table = createTurntable({ camera: FRONT });
    table.centreOn(figure);
    expect(shareOfPicture(table, figure)).toBeCloseTo(shareOfPicture(centredOnUsual(), standing(1)), 6);
    const depth = new Vector3(...figure.landmarks.headTop).project(table.camera).z;
    expect(Math.abs(depth)).toBeLessThan(1);
  });

  test('can be seen small in the picture and near', () => {
    const table = createTurntable({ camera: FRONT });
    table.centreOn(figure);
    zoom(table, 1000);
    expect(shareOfPicture(table, figure)).toBeLessThan(0.25);
    zoom(table, 1e-6);
    expect(shareOfPicture(table, figure)).toBeGreaterThan(2);
  });

  test('has the room it needs also when it takes the place of another one and the camera stays', () => {
    const table = centredOnUsual();
    const before = table.camera.position.clone();
    table.makeRoomFor(figure);
    table.settle();
    expect(table.camera.position.distanceTo(before)).toBeCloseTo(0, 9);
    zoom(table, 1000);
    expect(shareOfPicture(table, figure)).toBeLessThan(1);
  });
});

const centredOnUsual = (): Turntable => {
  const table = createTurntable({ camera: FRONT });
  table.centreOn(standing(1));
  return table;
};

test('centring keeps the side and the distance, and puts the figure in the middle', () => {
  const skeleton = solvePose(parsePose('asanakit: 3\nkind: pose\nid: standing\nname: Standing\n', 'standing.pose.yaml'));
  const table = createTurntable({ camera: { azimuth: -45, elevation: 10, roll: 0 } });
  const distance = table.camera.position.distanceTo(table.controls.target);
  table.centreOn(skeleton);
  table.settle();
  expect(table.controls.target.y).toBeCloseTo((skeleton.bounds.minY + skeleton.bounds.maxY) / 2, 9);
  expect(table.camera.position.distanceTo(table.controls.target)).toBeCloseTo(distance, 9);
  expect(table.angles()).toEqual({ azimuth: -45, elevation: 10, roll: 0 });
});
