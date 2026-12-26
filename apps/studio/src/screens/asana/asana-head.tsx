import type { JSX } from 'preact';
import { libraryPose } from '../../engine/library.js';
import type { Related } from '../../engine/variations.js';
import { formatRoute, goBack, goTo } from '../../router.js';
import { Button } from '../../ui/button.js';
import { MessagePlace } from '../../ui/message.js';
import { Toolbar } from '../../ui/toolbar.js';
import { justMade } from '../sheet/use-make-own.js';
import { OWNER_WORDS } from '../words.js';
import type { OpenAsana } from './open-asana.js';
import { MADE } from './words.js';

interface HeadProps {
  readonly id: string;
  readonly isWide: boolean;
  /** One heading for as long as the page is shown, because it has the focus. */
  readonly title: string;
  readonly asana: OpenAsana | undefined;
  /** The asanas of the teacher. */
  readonly own: readonly Related[];
}

const canOpen = (id: string, own: readonly Related[]): boolean => libraryPose(id) !== undefined || own.some((asana) => asana.id === id);

/** Its Sanskrit name, whose it is, and what it was made from. */
const Facts = ({ asana: { view, origin, parent }, own }: { readonly asana: OpenAsana; readonly own: readonly Related[] }): JSX.Element => (
  <>
    {view.pose.sanskrit !== undefined && <p class="asana-sanskrit" lang="sa-Latn">{view.pose.sanskrit}</p>}
    {origin === 'received' && <p class="asana-fact">{OWNER_WORDS.received}</p>}
    {parent !== undefined && (canOpen(parent.id, own)
      ? <a class="page-link" href={formatRoute({ page: 'asana', id: parent.id })}>From {parent.name}</a>
      : <p class="asana-fact">From {parent.name}</p>)}
  </>
);

/** They hand on what is open and change nothing, so they stand apart from the commands of the page. */
const HandOn = ({ id }: { readonly id: string }): JSX.Element => (
  <>
    <Button kind="link" onClick={() => goTo({ page: 'asana-share', id })}>Share</Button>
    <Button kind="link" onClick={() => goTo({ page: 'asana-export', id })}>Export</Button>
  </>
);

/** In the toolbar of a laptop, and below the arrow on a phone. */
export const AsanaHead = ({ id, isWide, title, asana, own }: HeadProps): JSX.Element => {
  const lead = <><h1 tabIndex={-1}>{title}</h1>{asana && <Facts asana={asana} own={own} />}</>;
  const back = (): void => goBack({ page: asana === undefined || asana.origin === 'library' ? 'library' : 'my-work' });
  return (
    <header class="asana-head">
      <Toolbar onBack={back} {...(isWide ? { lead } : {})}>{asana && <HandOn id={id} />}</Toolbar>
      {!isWide && lead}
      {/* It comes after its place, because a screen reader announces only what appears in a place it knows. */}
      <MessagePlace
        message={asana && justMade.value === id ? { text: MADE, tone: 'done', actions: [] } : undefined}
        onDismiss={() => { justMade.value = undefined; }}
      />
    </header>
  );
};
