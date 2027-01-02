import type { JSX } from 'preact';
import { formatRoute, goBack, goTo } from '../../router.js';
import { Button } from '../../ui/button.js';
import { OwnerMark } from '../../ui/owner-mark.js';
import { Toolbar } from '../../ui/toolbar.js';
import { EarlierLink } from '../origin/earlier-versions.js';
import type { OpenAsana } from './open-asana.js';

interface HeadProps {
  readonly id: string;
  readonly isWide: boolean;
  /** One heading for as long as the page is shown, because it has the focus. */
  readonly title: string;
  readonly asana: OpenAsana | undefined;
}

/** Its Sanskrit name, whose it is, and what it was made from. That leads to the whole trail. */
const Facts = ({ id, asana: { view, origin, parent, source } }: { readonly id: string; readonly asana: OpenAsana }): JSX.Element => (
  <>
    {view.pose.sanskrit !== undefined && <p class="asana-sanskrit" lang="sa-Latn">{view.pose.sanskrit}</p>}
    <OwnerMark of={{ kind: 'pose', origin, name: view.pose.name }} original={parent && formatRoute({ page: 'asana-origin', id })} />
    <EarlierLink kind="pose" source={source} />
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
export const AsanaHead = ({ id, isWide, title, asana }: HeadProps): JSX.Element => {
  const lead = <><h1 tabIndex={-1}>{title}</h1>{asana && <Facts id={id} asana={asana} />}</>;
  const back = (): void => goBack({ page: asana === undefined || asana.origin === 'library' ? 'asanas' : 'home' });
  return (
    <header class="asana-head">
      <Toolbar onBack={back} {...(isWide ? { lead } : {})}>{asana && <HandOn id={id} />}</Toolbar>
      {!isWide && lead}
    </header>
  );
};
