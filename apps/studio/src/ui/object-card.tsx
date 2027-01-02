import type { ComponentChildren, JSX, RefObject } from 'preact';
import type { FigureView } from '../engine/render.js';
import { Figure } from './figure.js';

interface ObjectCardProps {
  /** `start` is the one card that a screen begins with, and looks like the button it is. */
  readonly look?: 'plain' | 'start' | 'chosen';
  /** The name, which covers the whole card: a `CardName`, or a check box while somebody selects. */
  readonly name: ComponentChildren;
  /** One line of facts below it. */
  readonly facts?: string | undefined;
  /** What stands at the right of the words: an icon. */
  readonly end?: ComponentChildren;
}

const Words = ({ name, facts, end }: Omit<ObjectCardProps, 'look'>): JSX.Element => (
  <>
    <div class="card-words">
      {name}
      {facts !== undefined && <p class="card-facts">{facts}</p>}
    </div>
    {end}
  </>
);

interface SheetCardProps extends ObjectCardProps {
  /** Up to four from all over the sheet. They say no more than the name does, so they are silent. Undefined when the sheet has no asana. */
  readonly figures: readonly FigureView[] | undefined;
  /** The place of the figures, for a caller that looks for them only when the card is near the screen. */
  readonly figuresPlace?: RefObject<HTMLSpanElement>;
}

/** A sheet: some of its figures in a row, and its name below. */
export const SheetCard = ({ look = 'plain', figures, figuresPlace, ...words }: SheetCardProps): JSX.Element => (
  <div class="card object-card" data-look={look}>
    {figures !== undefined && (
      <span ref={figuresPlace ?? null} class="card-figures" aria-hidden="true">
        {figures.map((view) => <Figure key={view.hash ?? view.pose.id} view={view} place="card" caption="beside" />)}
      </span>
    )}
    <div class="card-line"><Words {...words} /></div>
  </div>
);

interface AsanaCardProps extends ObjectCardProps {
  readonly view: FigureView;
}

/** An asana: its figure, and the name beside it. */
export const AsanaCard = ({ look = 'plain', view, ...words }: AsanaCardProps): JSX.Element => (
  <div class="card object-card" data-look={look}>
    <div class="card-line">
      <span aria-hidden="true"><Figure view={view} place="row" caption="beside" /></span>
      <Words {...words} />
    </div>
  </div>
);
