import { describe, expect, test } from 'vitest';
import { aimOf } from './aim.js';

describe('pulling a bone aims it at the finger', () => {
  test('to the side, to the front, up and down', () => {
    expect(aimOf({ pivot: [0, 1, 0], target: [0.5, 1, 0] })).toEqual({ azimuth: 90, elevation: 0 });
    expect(aimOf({ pivot: [0, 1, 0], target: [0, 1, 0.5] })).toEqual({ azimuth: 0, elevation: 0 });
    expect(aimOf({ pivot: [0, 1, 0], target: [-0.5, 1.5, 0] })).toEqual({ azimuth: -90, elevation: 45 });
    expect(aimOf({ pivot: [0, 1, 0], target: [0.5, 0.5, 0] })).toEqual({ azimuth: 90, elevation: -45 });
  });

  test('a figure that is turned in the room has the direction from its own front', () => {
    const toTheLeftOfTheRoom = { pivot: [0, 1, 0], target: [0.5, 1, 0] } as const;
    expect(aimOf(toTheLeftOfTheRoom, { root: { yaw: 90 } })).toEqual({ azimuth: 0, elevation: 0 });
    expect(aimOf({ pivot: [0, 1, 0], target: [0, 1, 0.5] }, { root: { pitch: 90 } })).toMatchObject({ elevation: 90 });
  });

  test('a finger exactly on the joint the bone swings around says no direction', () => {
    expect(aimOf({ pivot: [0.2, 1, 0], target: [0.2, 1, 0] })).toBeNull();
  });
});
