import { readFileSync } from 'node:fs';
import { STYLE_IDS, STYLES } from '@franzenzenhofer/asanakit-engine';
import { describe, expect, it } from 'vitest';
import { libraryPoses } from './library.js';
import { figurePicture, type FigureView } from './render.js';
import { SIDE_NAMES } from './side-letters.js';

const poses = libraryPoses();
const TILE = { width: 171, height: 168 };

const lettersOf = (id: string, look: Omit<FigureView, 'pose'> = {}): ReturnType<typeof figurePicture>['letters'] => {
  const found = poses.find(({ pose }) => pose.id === id);
  if (found === undefined) throw new Error(`no pose ${id}`);
  return figurePicture({ pose: found.pose, style: 'stick', ...look }, TILE).letters;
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

  it('are not there when one leg hides the other, because nobody could tell which one is meant', () => {
    expect(lettersOf('savasana', { camera: 'side' })).toBeUndefined();
    expect(lettersOf('adho-mukha-svanasana', { camera: 'side' })).toBeUndefined();
  });

  it('are not there in the Tree, whose lifted foot lies on the leg that stands', () => {
    expect(lettersOf('vrksasana', { camera: 'front' })).toBeUndefined();
  });
});

describe('the key in words', () => {
  const colours = STYLE_IDS.map((id) => STYLES[id].figure);

  it('says black and grey where the figure is, and blue in Ruled', () => {
    const { stroke, strokeLeft } = STYLES.stick.figure;
    STYLE_IDS.forEach((id, at) => {
      const isBlack = colours[at]?.stroke === stroke && colours[at].strokeLeft === strokeLeft;
      expect(SIDE_NAMES[id], id).toEqual(isBlack ? { right: 'black', left: 'grey' } : { right: 'dark blue', left: 'light blue' });
    });
  });

  it('has a sample in the blue of the engine', () => {
    const tokens = readFileSync(new URL('../../../../docs/design/tokens.css', import.meta.url), 'utf8');
    const { stroke, strokeLeft } = STYLES.blueprint.figure;
    expect(tokens).toContain(`--ruled-right: ${stroke};`);
    expect(tokens).toContain(`--ruled-left: ${strokeLeft};`);
  });
});
