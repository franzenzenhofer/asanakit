import { Group, OrthographicCamera, PerspectiveCamera } from 'three';
import { describe, expect, test } from 'vitest';
import { createGrip } from './grip.js';
import type { View } from './pick.js';

// 200 by 200 pixels show 2 by 2 units from the front, the origin in the middle.
const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
camera.position.set(0, 0, 5);
camera.updateMatrixWorld();
const view: View = { rect: { left: 0, top: 0, width: 200, height: 200 }, camera, figure: new Group() };

const HELD = { bone: 'thighL', joint: 'kneeL' } as const;
const grab = () => createGrip(HELD, { start: [0, 0.5, 0.2], end: [0, 0, 0.3] }, { x: 100, y: 100 });

describe('pulling a bone', () => {
  test('a trembling finger pulls nothing', () => {
    const grip = grab();
    expect(grip.pullTo({ x: 104, y: 103 }, view)).toBeNull();
    expect(grip.pulled()).toBe(false);
  });

  test('says where the finger is in space, at the depth of the end of the bone', () => {
    const pull = grab().pullTo({ x: 150, y: 50 }, view);
    expect(pull).toMatchObject({ bone: 'thighL', joint: 'kneeL', pivot: [0, 0.5, 0.2] });
    const target = pull?.target ?? [];
    [0.5, 0.5, 0.3].forEach((value, axis) => expect(target[axis]).toBeCloseTo(value, 9));
  });

  test('once pulled, it follows the finger back to where it began', () => {
    const grip = grab();
    grip.pullTo({ x: 150, y: 100 }, view);
    expect(grip.pullTo({ x: 101, y: 100 }, view)).not.toBeNull();
    expect(grip.pulled()).toBe(true);
  });

  test('a bone end behind the eye cannot be pulled', () => {
    const close = new PerspectiveCamera(38, 1, 0.01, 100);
    close.updateMatrixWorld();
    expect(grab().pullTo({ x: 150, y: 50 }, { ...view, camera: close })).toBeNull();
  });
});
