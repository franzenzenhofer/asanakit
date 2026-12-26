import type { JSX } from 'preact';
import { NOTICE, OUTLINE_HEIGHT, RETRY, type Outline } from './typeface-outlines.js';

/** Words as drawings, each one its own, so that a long line can wrap. */
const Outlined = ({ outlines }: { readonly outlines: readonly Outline[] }): JSX.Element => (
  <span class="outlined">
    <span class="visually-hidden">{outlines.map(({ word }) => word).join(' ')}</span>
    {outlines.map(({ word, width, path }) => (
      <svg key={word} viewBox={`0 0 ${width} ${OUTLINE_HEIGHT}`} aria-hidden="true">
        <path d={path} />
      </svg>
    ))}
  </span>
);

/** Written without the typeface, because that is what is missing. */
export const TypefaceNotice = ({ onRetry }: { readonly onRetry: () => void }): JSX.Element => (
  <div class="typeface-notice">
    {/* Every page has a title for whoever cannot see it. */}
    <h1 class="visually-hidden">asanakit Studio</h1>
    <div role="alert">
      <Outlined outlines={NOTICE} />
    </div>
    <button type="button" class="button button-secondary" onClick={onRetry}>
      <Outlined outlines={RETRY} />
    </button>
  </div>
);
