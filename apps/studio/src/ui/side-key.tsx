import type { JSX } from 'preact';
import type { FigurePicture } from '../engine/render.js';

/**
 * Which limbs are the right ones: R and L below the legs, or the key in words when one leg hides the other. The words always
 * take their room. Which of the two it will be is known only when the figure is drawn, and by then nothing may move. A figure
 * that turns has no letters.
 */
export const SideKey = ({ picture }: { readonly picture: Pick<FigurePicture, 'letters'> | undefined }): JSX.Element => {
  const letters = picture?.letters;
  return (
    <span class="side-key" aria-hidden="true">
      <span class="side-words" data-shown={picture !== undefined && letters === undefined}>
        <span class="side-word side-right">R black</span>
        <span class="side-word side-left">L grey</span>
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
