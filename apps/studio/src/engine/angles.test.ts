import { describe, expect, it } from 'vitest';
import { angleOf, anglesFor, lookFrom, movedCamera, nextTurn, turnedTo, type Look } from './angles.js';
import { libraryPose, libraryPoses } from './library.js';
import { figurePicture } from './render.js';

const SIZE = { width: 358, height: 256 };
const BY_HAND = { azimuth: 40, elevation: 15 };
const TURNED = { azimuth: 30, elevation: -10, roll: 0 };

const labels = (...given: Parameters<typeof anglesFor>): string[] => anglesFor(...given).map(({ label }) => label);

describe('the angles of an asana', () => {
  it('are the six of the design', () => {
    expect(labels('front')).toEqual(['Front', 'Back', 'Left', 'Right', '3/4', 'Top']);
  });

  it('each give another picture', () => {
    const warrior = libraryPose('virabhadrasana-b');
    if (warrior === undefined) throw new Error('no Warrior II');
    const pictures = anglesFor(warrior.pose.camera).map(({ camera }) => figurePicture({ ...warrior, style: 'stick', camera }, SIZE).svg);
    expect(new Set(pictures).size).toBe(6);
  });

  it('have a view of its own first when the asana is seen from none of them, and lead back to it', () => {
    expect(labels(BY_HAND)).toEqual(['As drawn', 'Front', 'Back', 'Left', 'Right', '3/4', 'Top']);
    expect(lookFrom(BY_HAND, {})).toMatchObject({ value: 'drawn', camera: BY_HAND });
    expect(lookFrom(BY_HAND, { angle: 'top' })).toMatchObject({ value: 'top', camera: 'top' });
  });

  it.each([['side', 'right'], ['three-quarter', 'three-quarter'], [{ azimuth: 180 }, 'back'], [{ azimuth: 0, roll: 5 }, 'drawn'], ['bottom', 'drawn']] as const)(
    '%o is %s', (camera, angle) => {
      expect(angleOf(camera)).toBe(angle);
    });

  it('have the one that every bundled asana begins with', () => {
    for (const { pose: { camera } } of libraryPoses()) expect(anglesFor(camera).map(({ value }) => value)).toContain(angleOf(camera));
  });
});

describe('an asana that was turned by hand', () => {
  const look = turnedTo('front', {}, TURNED);

  it('is seen from there, and the row has a name for it at its end', () => {
    expect(lookFrom('front', look)).toMatchObject({ value: 'turned', camera: TURNED });
    expect(labels('front', look.turned)).toEqual(['Front', 'Back', 'Left', 'Right', '3/4', 'Top', 'As turned']);
  });

  it('can be seen from elsewhere, and from there again', () => {
    const top: Look = { ...look, angle: 'top' };
    expect(lookFrom('front', top)).toMatchObject({ value: 'top' });
    expect(lookFrom('front', { ...top, angle: 'turned' })).toMatchObject({ camera: TURNED });
  });

  it.each([
    ['front', { azimuth: 180, elevation: 0, roll: 0 }, 'back'],
    ['front', { azimuth: -180, elevation: 0, roll: 0 }, 'back'],
    [BY_HAND, { ...BY_HAND, roll: 0 }, 'drawn'],
  ] as const)('from %o to %o is at %s, and what was turned before is still known', (own, camera, angle) => {
    expect(turnedTo(own, look, camera)).toEqual({ angle, turned: TURNED });
  });

  it('is seen from its own view when the one that was chosen is gone, because another tab changed the asana', () => {
    expect(lookFrom('back', { angle: 'drawn' })).toMatchObject({ value: 'back', camera: 'back' });
  });
});

describe('a step made from what is seen', () => {
  it('has no camera while the asana is seen as it is drawn, whichever way that was chosen', () => {
    expect(movedCamera('front', {})).toBeUndefined();
    expect(movedCamera('front', { angle: 'front' })).toBeUndefined();
    expect(movedCamera('side', { angle: 'right' })).toBeUndefined();
    expect(movedCamera(BY_HAND, { angle: 'drawn', turned: TURNED })).toBeUndefined();
  });

  it('has the angle that was chosen, or found by turning', () => {
    expect(movedCamera('front', { angle: 'top' })).toBe('top');
    expect(movedCamera(BY_HAND, { angle: 'front' })).toBe('front');
    expect(movedCamera('front', turnedTo('front', {}, TURNED))).toEqual(TURNED);
  });
});

describe('an arrow key', () => {
  it('walks around the figure and goes higher and lower', () => {
    expect(nextTurn('ArrowRight', 'front')).toEqual({ azimuth: 15, elevation: 0, roll: 0 });
    expect(nextTurn('ArrowLeft', 'front')).toEqual({ azimuth: -15, elevation: 0, roll: 0 });
    expect(nextTurn('ArrowUp', TURNED)).toEqual({ azimuth: 30, elevation: 5, roll: 0 });
    expect(nextTurn('ArrowDown', TURNED)).toEqual({ azimuth: 30, elevation: -25, roll: 0 });
  });

  it('goes all the way round, but not over the head or under the feet', () => {
    expect(nextTurn('ArrowRight', 'back')).toMatchObject({ azimuth: -165 });
    expect(nextTurn('ArrowLeft', { azimuth: -180 })).toMatchObject({ azimuth: 165 });
    expect(nextTurn('ArrowLeft', { azimuth: -165 })).toMatchObject({ azimuth: 180 });
    expect(nextTurn('ArrowUp', 'top')).toMatchObject({ elevation: 90 });
    expect(nextTurn('ArrowDown', { elevation: -80 })).toMatchObject({ elevation: -90 });
  });

  it('is the only key that turns it', () => {
    expect(nextTurn('Tab', 'front')).toBeUndefined();
  });
});
