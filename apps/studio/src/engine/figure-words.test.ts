import { CAMERA_PRESET_IDS, parsePose } from '@franzenzenhofer/asanakit-engine';
import { describe, expect, it } from 'vitest';
import { figureWords, viewWords } from './figure-words.js';

const poseWith = (lines: string): ReturnType<typeof parsePose> =>
  parsePose(`asanakit: 3\nkind: pose\nid: warrior\nname: Warrior II\nsanskrit: Vīrabhadrāsana B\n${lines}`, 'warrior.pose.yaml');

const warrior = poseWith('camera: front\nshows: left\n');
const boat = poseWith('camera: side\n');

describe('from where a figure is seen, in words', () => {
  it('has words for every preset, and only the profile has two names', () => {
    expect(CAMERA_PRESET_IDS.map((id) => [id, viewWords(id)])).toEqual([
      ['front', 'front view'],
      ['back', 'back view'],
      ['left', 'view from the left'],
      ['right', 'view from the right'],
      ['side', 'view from the right'],
      ['three-quarter', 'view from the front right'],
      ['top', 'view from above'],
      ['bottom', 'view from below'],
    ]);
  });

  it.each([
    [{ azimuth: 10 }, 'front view'],
    [{ azimuth: 360 }, 'front view'],
    [{ azimuth: 135 }, 'view from the back left'],
    [{ azimuth: 270 }, 'view from the right'],
    [{ azimuth: -180 }, 'back view'],
    [{ azimuth: 0, elevation: 40 }, 'front view and a little from above'],
    [{ azimuth: 90, elevation: -30 }, 'view from the left and a little from below'],
    [{ azimuth: 200, elevation: 80 }, 'view from above'],
  ])('%o is "%s"', (camera, words) => {
    expect(viewWords(camera)).toBe(words);
  });
});

describe('what a figure says to somebody who cannot see it', () => {
  it('has the name, the camera of the pose and the side it shows', () => {
    expect(figureWords({ pose: warrior })).toBe('Warrior II, front view, left side.');
    expect(figureWords({ pose: boat })).toBe('Warrior II, view from the right.');
  });

  it('has the camera and the side that are asked for', () => {
    expect(figureWords({ pose: warrior, camera: 'back', side: 'right' })).toBe('Warrior II, back view, right side.');
  });

  it('is seen from the other side when the other side is asked for', () => {
    const lunge = poseWith('camera: side\nshows: left\n');
    expect(figureWords({ pose: lunge })).toBe('Warrior II, view from the right, left side.');
    expect(figureWords({ pose: lunge, side: 'right' })).toBe('Warrior II, view from the left, right side.');
    expect(figureWords({ pose: lunge, camera: 'left', side: 'right' })).toBe('Warrior II, view from the right, right side.');
  });

  it('does not say again what stands beside the figure', () => {
    expect(figureWords({ pose: warrior }, 'beside')).toBe('Front view, left side.');
  });

  it('reads a step in the order of the design', () => {
    const step = { numbers: [2], name: 'Warrior II', sides: ['left', 'right'], hold: { breaths: 5 } } as const;
    expect(figureWords({ pose: warrior }, step)).toBe('Step 2, Warrior II, front view, left then right, 5 breaths each.');
  });

  it('reads all a step can say, and the note as a sentence of its own', () => {
    const step = { numbers: [3], name: 'Slow warrior', sides: ['right'], hold: { seconds: 1 }, breath: 'inhale', note: 'Soft knees.' } as const;
    expect(figureWords({ pose: warrior }, step)).toBe('Step 3, Slow warrior, front view, right side, 1 second, inhale. Soft knees.');
  });

  it('leaves out what a step does not say', () => {
    expect(figureWords({ pose: boat }, { numbers: [1], name: 'Warrior II', sides: [] })).toBe('Step 1, Warrior II, view from the right.');
    expect(figureWords({ pose: boat }, { numbers: [1], name: 'Warrior II', sides: [], hold: { seconds: 90 }, breath: 'free' }))
      .toBe('Step 1, Warrior II, view from the right, 90 seconds, breathe freely.');
  });
});
