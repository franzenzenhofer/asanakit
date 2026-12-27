import { describe, expect, test } from 'vitest';
import { parseCamera, parseCount, parseKeypointFormat, parsePaper, parseStyle } from './option-values.js';

describe('a camera', () => {
  test.each([
    ['three-quarter', 'three-quarter'],
    ['30', { azimuth: 30 }],
    ['30, -15,5', { azimuth: 30, elevation: -15, roll: 5 }],
    ['elevation=15', { elevation: 15 }],
    ['roll = 5, azimuth = 30', { azimuth: 30, roll: 5 }],
    ['30,roll=5', { azimuth: 30, roll: 5 }],
    ['roll=5,30', { azimuth: 30, roll: 5 }],
  ])('%s', (text, camera) => {
    expect(parseCamera(text)).toEqual(camera);
  });

  test.each([
    ['bakc', '--camera: "bakc" is neither a view (front, back, left, right, side, three-quarter, top, bottom) nor an angle'],
    ['', '--camera: "" is neither a view'],
    ['30,,15', '--camera: "" is neither a view'],
    ['azimuth=', '--camera: "" is neither a view'],
    ['azimuth=1=2', '--camera: "1=2" is neither a view'],
    ['toString', '--camera: "toString" is neither a view'],
    ['tilt=5', '--camera: unknown key "tilt" (use azimuth, elevation, roll)'],
    ['1,2,3,4', '--camera takes at most three angles: azimuth,elevation,roll'],
    ['30,azimuth=40', '--camera: "30,azimuth=40" says azimuth twice'],
  ])('"%s" is an error', (text, message) => {
    expect(() => parseCamera(text)).toThrow(message);
  });
});

test.each(['ink', 'poster', 'minimal', 'silhouette'])('the removed style %s is unknown like any other word', (id) => {
  expect(() => parseStyle(id)).toThrow(`Unknown style "${id}". Available: stick, blueprint, outline, solid, anatomy`);
});

test.each([
  { parse: parseStyle, good: 'solid', error: 'Unknown style "x". Available: stick, ' },
  { parse: parsePaper, good: 'a4', error: 'Unknown paper "x". Known: a4, letter' },
  { parse: parseKeypointFormat, good: 'coco17', error: 'Unknown keypoint format "x". Available: mediapipe33, coco17' },
])('$good is taken, and an unknown word is an error that lists the known ones', ({ parse, good, error }) => {
  expect(parse(good)).toBe(good);
  expect(() => parse('x')).toThrow(error);
});

describe('an option that counts something', () => {
  test.each([
    ['width', 1, 100_000], ['height', 1, 100_000], ['scale', 1, 100_000], ['columns', 1, 1000], ['pages', 1, 1000], ['frames', 2, 1000],
  ] as const)('--%s is a whole number from %i to %i', (name, least, most) => {
    expect([least, most].map((value) => parseCount(String(value), name))).toEqual([least, most]);
    for (const text of [String(least - 1), String(most + 1), '4294967296', '1e300', '-3', '2.5', 'many', '']) {
      expect(() => parseCount(text, name)).toThrow(`--${name} must be a whole number from ${least} to ${most}, got "${text}"`);
    }
  });
});
