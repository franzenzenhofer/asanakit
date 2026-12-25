import type { JSX } from 'preact';

/** Five pen strokes, the count of one held asana. Decoration: a screen reader hears nothing. */
export const BrandMark = (): JSX.Element => (
  <svg class="brand-mark" viewBox="0 0 48 20" aria-hidden="true">
    <path d="M1 19 9.4 1M10.4 19 18.8 1M19.8 19 28.2 1M29.2 19 37.6 1M38.6 19 47 1" />
  </svg>
);
