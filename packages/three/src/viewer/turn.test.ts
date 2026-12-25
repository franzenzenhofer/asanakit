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
