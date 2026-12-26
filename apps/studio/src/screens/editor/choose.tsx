import type { JSX } from 'preact';
import type { PanelProps } from './panel.js';
import { Borrow } from './borrow.js';
import { Mirror } from './mirror.js';
import { Props } from './props.js';
import { TakeVariation } from './take-variation.js';

/** The first way to change an asana, by tapping pictures: every tap is one step for Undo. */
export const Choose = (props: PanelProps): JSX.Element => (
  <div class="choose">
    <TakeVariation {...props} />
    <Borrow {...props} />
    <Props {...props} />
    <Mirror {...props} />
  </div>
);
