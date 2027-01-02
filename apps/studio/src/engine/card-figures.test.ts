import { expect, it } from 'vitest';
import { cardFigures } from './card-figures.js';
import { libraryPose } from './library.js';
import type { FigureView } from './render.js';

const views = (...ids: readonly string[]): FigureView[] => ids.map((id) => libraryPose(id) ?? expect.fail(`no ${id}`));
const chosen = (...ids: readonly string[]): string[] => cardFigures(views(...ids)).map(({ pose }) => pose.id);

it('leaves out what is seen from above, as long as there is anything else', () => {
  expect(chosen('sukhasana', 'tadasana', 'baddha-konasana', 'vrksasana')).toEqual(['tadasana', 'vrksasana']);
});

it('shows what is seen from above when there is nothing else', () => {
  expect(chosen('sukhasana', 'baddha-konasana')).toEqual(['sukhasana', 'baddha-konasana']);
});

it('goes by the camera of the step, not by that of the asana', () => {
  const [tree, mountain] = views('vrksasana', 'tadasana') as [FigureView, FigureView];
  expect(cardFigures([{ ...tree, camera: 'top' }, mountain])).toEqual([mountain]);
});

it('takes four at most, from all over the sheet', () => {
  expect(chosen('tadasana', 'vrksasana', 'uttanasana', 'balasana', 'bitilasana', 'marjaryasana', 'virabhadrasana-a', 'virabhadrasana-b'))
    .toEqual(['vrksasana', 'balasana', 'marjaryasana', 'virabhadrasana-b']);
});
