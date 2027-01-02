import type { ComponentChildren, JSX, RefObject } from 'preact';
import { goBack, type KnownRoute } from '../router.js';
import { Toolbar } from './toolbar.js';

interface PageHeadProps {
  /** One heading for as long as the page is shown, because it has the focus. */
  readonly title: string;
  /** Where Back leads when nothing is behind this page. A place of the navigation has no Back. */
  readonly parent?: KnownRoute;
  /** The title stands below the arrow, or beside it. */
  readonly titlePlace?: 'below' | 'beside';
  /** For a page that looks for something in its head, such as a message that has to come into view. */
  readonly headRef?: RefObject<HTMLElement>;
  /** Facts, commands and messages, a line each. */
  readonly children?: ComponentChildren;
}

/** How a page begins: Back, its title, and what belongs to it. It scrolls away with the page. */
export const PageHead = ({ title, parent, titlePlace = 'below', headRef, children }: PageHeadProps): JSX.Element => {
  const heading = <h1 tabIndex={-1}>{title}</h1>;
  const isBeside = titlePlace === 'beside';
  return (
    <header ref={headRef ?? null} class="page-head">
      {parent !== undefined && <Toolbar onBack={() => goBack(parent)} {...(isBeside ? { lead: heading } : {})} />}
      {!isBeside && heading}
      {children}
    </header>
  );
};
