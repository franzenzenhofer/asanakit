import type { JSX } from 'preact';
import { Checkbox } from '../../ui/checkbox.js';

interface WhatIsIncludedProps {
  /** Undefined for a single asana, which is not counted. */
  readonly counts: string | undefined;
  /** What else goes along, each with what it is. */
  readonly rows: readonly (readonly [string, string])[];
  /** Who can read it. Undefined when it can leave this device in no way. */
  readonly readers: string | undefined;
  /** Whether the notes go along. Undefined when there are none. */
  readonly withNotes: boolean | undefined;
  readonly onToggleNotes: () => void;
}

/** What goes along, before anybody taps anything. The choice is at its top, so that it is in view on a low window too. */
export const WhatIsIncluded = ({ counts, rows, readers, withNotes, onToggleNotes }: WhatIsIncludedProps): JSX.Element => (
  <section class="share-included">
    <div class="share-choice">
      <h3>What is included</h3>
      {withNotes !== undefined && <Checkbox label="Include notes" checked={withNotes} onToggle={onToggleNotes} />}
    </div>
    {counts !== undefined && <p>{counts}</p>}
    <dl class="share-rows">
      {rows.map(([what, items]) => <div key={what}><dt>{what}</dt><dd>{items}</dd></div>)}
    </dl>
    {readers !== undefined && <p>{readers}</p>}
  </section>
);
