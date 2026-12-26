import type { JSX } from 'preact';
import { strokeGroups } from './strokes.js';

/** As high as its box. Size, lean and pen come from the style sheet. */
const Stroke = (): JSX.Element => <svg class="tally-stroke"><line x1="50%" x2="50%" y2="100%" /></svg>;

/** A stroke of the pen for each breath, beside the words that say how many. Decoration: a screen reader hears nothing. */
export const Tally = ({ count }: { readonly count: number }): JSX.Element | null => {
  const groups = strokeGroups(count);
  if (groups.length === 0) return null;
  return (
    <span class="tally" aria-hidden="true">
      {groups.map((strokes, group) => (
        <span key={group} class="tally-group">{Array.from({ length: strokes }, (_, stroke) => <Stroke key={stroke} />)}</span>
      ))}
    </span>
  );
};
