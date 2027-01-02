import type { JSX } from 'preact';
import { DOT, HALF, HEAD, MARK_BOX, MIRROR } from './mark-shape.js';

/** Somebody who sits before the red dot. Decoration: the word beside it is what a screen reader says. */
export const BrandMark = (): JSX.Element => (
  <svg class="brand-mark" viewBox={`0 0 ${MARK_BOX} ${MARK_BOX}`} aria-hidden="true">
    <circle {...DOT} />
    <g fill-rule="evenodd">
      <circle {...HEAD} />
      <path d={HALF} />
      <path d={HALF} transform={MIRROR} />
    </g>
  </svg>
);
