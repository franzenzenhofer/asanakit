import type { JSX } from 'preact';
import { MARK_PATH } from './mark-path.js';

/** Somebody who sits on the ground. Decoration: the word beside it is what a screen reader says. */
export const BrandMark = (): JSX.Element => (
  <svg class="brand-mark" viewBox="0 0 100 100" aria-hidden="true">
    <path d={MARK_PATH} />
  </svg>
);
