import type { JSX } from 'preact';
import type { FigurePicture, FigureView } from '../engine/render.js';
import { SIDE_NAMES } from '../engine/side-letters.js';
import { chosenStyle } from '../store/chosen.js';

interface SideKeyProps {
  readonly picture: Pick<FigurePicture, 'letters'> | undefined;
  /** The figure it is about. Without a style it has that of the settings, as in `Figure`. Before that is known no words are seen, they only take their room. */
  readonly view: Pick<FigureView, 'style'>;
}

/**
 * Which limbs are the right ones: R and L below the legs, or the key in words when one leg hides the other. The words always
 * take their room. Which of the two it will be is known only when the figure is drawn, and by then nothing may move. A figure
 * that turns has no letters.
 */
export const SideKey = ({ picture, view: { style = chosenStyle.value ?? 'stick' } }: SideKeyProps): JSX.Element => {
  const { right, left } = SIDE_NAMES[style];
  const letters = picture?.letters;
  return (
    <span class="side-key" aria-hidden="true">
      <span class="side-words" data-drawn={style} data-shown={picture !== undefined && letters === undefined}>
        <span class="side-word side-right">R {right}</span>
        <span class="side-word side-left">L {left}</span>
      </span>
      {letters && (
        <svg class="side-letters">
          <text x={letters.right} y="1em">R</text>
          <text x={letters.left} y="1em">L</text>
        </svg>
      )}
    </span>
  );
};
