import type { ComponentChildren, JSX, RefObject } from 'preact';

interface CardProps {
  /** Where the figure stands: above the words, or beside them. */
  readonly layout: 'above' | 'beside';
  /** The figure with its ground. Its size comes from the list that the card is in. */
  readonly figure: ComponentChildren;
  /** The place of the figure, for a caller that looks for it only when the card is near the screen. */
  readonly figurePlace?: RefObject<HTMLSpanElement>;
  /** For a figure that says no more than the words do. */
  readonly isSilent?: boolean;
  /** The words: a `CardName` first, then what belongs to it. */
  readonly children: ComponentChildren;
}

/**
 * A figure and its words, which belong together. What holds them together is the class `card`, and the tokens `--card`, `--card-edge`,
 * `--card-shadow` and `--radius` say how it looks. The cards of the index, the rows of a list and the pictures to choose from have it too.
 */
export const Card = ({ layout, figure, figurePlace, isSilent, children }: CardProps): JSX.Element => (
  <div class={`card card-${layout}`}>
    <span ref={figurePlace ?? null} class="card-figure" aria-hidden={isSilent}>{figure}</span>
    <div class="card-words">{children}</div>
  </div>
);

interface CardNameProps {
  readonly href: string;
  readonly children: ComponentChildren;
}

/** The name of a card, which is its one link. The whole card leads where the name does. */
export const CardName = ({ href, children }: CardNameProps): JSX.Element => <a class="card-name" href={href}>{children}</a>;
