import type { ComponentChildren, JSX } from 'preact';

interface CardProps {
  /** The figure with its ground. Its size comes from the list that the card is in. */
  readonly figure: ComponentChildren;
  /** The words: a `CardName` first, then what belongs to it. */
  readonly children: ComponentChildren;
}

/**
 * A figure and the words below it, which belong together. What holds them together is the class `card`. The cards of the index, the rows of a list and the pictures to choose from have it too.
 */
export const Card = ({ figure, children }: CardProps): JSX.Element => (
  <div class="card card-above">
    <span class="card-figure">{figure}</span>
    <div class="card-words">{children}</div>
  </div>
);

interface CardNameProps {
  readonly href: string;
  readonly children: ComponentChildren;
}

/** The name of a card, which is its one link. The whole card leads where the name does. */
export const CardName = ({ href, children }: CardNameProps): JSX.Element => <a class="card-name" href={href}>{children}</a>;
