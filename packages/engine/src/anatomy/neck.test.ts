import { describe, expect, test } from 'vitest';
import { parsePose } from '../format/index.js';
import { validatePose } from './validate.js';

const withHead = (direction: string): { code: string; severity: string; message: string }[] =>
  validatePose(
    parsePose(`asanakit: 3\nkind: pose\nid: t\nname: T\nfigure:\n  aim:\n    head: ${direction}\n`, 't.pose.yaml'),
  ).filter((i) => i.code.startsWith('cervical-'));

const RAISE_THE_SHOULDERS =
  'Let the upper back share the curve, or lift the head. In a shoulderstand or plough, raise the shoulders on folded blankets or let the trunk slant.';

describe('the whole neck, head against chest', () => {
  test('turning follows the rule of all joints: 90 is trained, 100 a warning, more an error', () => {
    const turned = [90, 95, 100, 101].map((twist) => withHead(`{ azimuth: 0, elevation: 90, twist: ${twist} }`));
    expect(turned.map((issues) => issues.map((i) => i.severity))).toEqual([[], ['warning'], ['warning'], ['error']]);
    expect(turned[1]?.[0]?.message).toBe(
      'The head is turned 95° from the chest, outside the 90° a trained neck reaches. Turn the upper back with it, or turn the head less.',
    );
    expect(turned[3]?.[0]?.message).toContain('turned 101° from the chest, far outside the 90°');
  });

  test.each([
    [0, 'forward', 70, RAISE_THE_SHOULDERS],
    [180, 'back', 85, 'Arch the upper back and let the ribcage carry the curve, not the neck.'],
    [90, 'sideways', 55, 'Let the upper back lean with it.'],
  ])('bent toward azimuth %i it is bent %s, with its own limit and advice', (azimuth, way, limit, advice) => {
    const bends = (degrees: number): string[] =>
      withHead(`{ azimuth: ${azimuth}, elevation: ${90 - degrees} }`)
        .filter((i) => i.code === 'cervical-bend')
        .map((i) => i.message);
    expect(bends(limit)).toEqual([]);
    expect(bends(limit + 5)).toEqual([
      `The head is bent ${limit + 5}° ${way} on the chest, outside the ${limit}° a trained neck reaches. ${advice}`,
    ]);
  });

  test.each([[0, 'forward'], [180, 'back'], [90, 'sideways']])('bent toward azimuth %i, %s, 100 is still a warning and 101 an error', (azimuth) => {
    const severities = (degrees: number): string[] =>
      withHead(`{ azimuth: ${azimuth}, elevation: ${90 - degrees} }`)
        .filter((i) => i.code === 'cervical-bend')
        .map((i) => i.severity);
    expect([90, 100, 101, 120].map(severities)).toEqual([['warning'], ['warning'], ['error'], ['error']]);
  });
});
