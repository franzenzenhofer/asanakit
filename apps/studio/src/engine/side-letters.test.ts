import { describe, expect, it } from 'vitest';
import { libraryPoses } from './library.js';
import { figurePicture, type FigureView } from './render.js';

const poses = await libraryPoses();
const TILE = { width: 171, height: 168 };

const lettersOf = (id: string, look: Omit<FigureView, 'pose'> = {}): ReturnType<typeof figurePicture>['letters'] => {
  const found = poses.find(({ pose }) => pose.id === id);
  if (found === undefined) throw new Error(`no pose ${id}`);
  return figurePicture({ pose: found.pose, ...look }, TILE).letters;
};

describe('the letters R and L below a figure', () => {
  it('stand below the legs: R on the left of a front view, and on the right from behind', () => {
    const front = lettersOf('virabhadrasana-b', { camera: 'front' });
    const back = lettersOf('virabhadrasana-b', { camera: 'back' });
    expect(front?.right).toBeLessThan(front?.left ?? NaN);
    expect(back?.right).toBeGreaterThan(back?.left ?? NaN);
  });

  it('change places with the side', () => {
    const [one, other] = [lettersOf('virabhadrasana-b', { side: 'left' }), lettersOf('virabhadrasana-b', { side: 'right' })];
    expect(other?.right).toBeCloseTo(TILE.width - (one?.left ?? NaN), 3);
  });

  it('are there when the feet are close and only a knee points out', () => {
    expect(lettersOf('vrksasana', { camera: 'front' })).toBeDefined();
  });

  it('are not there when one leg hides the other, because nobody could tell which one is meant', () => {
    expect(lettersOf('savasana', { camera: 'side' })).toBeUndefined();
    expect(lettersOf('adho-mukha-svanasana', { camera: 'side' })).toBeUndefined();
  });
});
