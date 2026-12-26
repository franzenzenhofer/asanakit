import type { JSX } from 'preact';
import { useEffect, useMemo, useRef } from 'preact/hooks';
import type { DocumentKind } from '../../engine/documents.js';
import { formatRoute, goBack, type KnownRoute } from '../../router.js';
import { Button } from '../../ui/button.js';
import { MessagePlace } from '../../ui/message.js';
import { nameWindow } from '../../ui/name-window.js';
import { Toolbar } from '../../ui/toolbar.js';
import { NotHere, NotOpened } from '../sheet/not-opened.js';
import { useFollowed } from '../use-stored.js';
import { originLoader, type Compared, type OpenOrigin, type PlacedAncestor } from './load-origin.js';
import { SideBySide } from './side-by-side.js';
import { useGoBack, type GoBack } from './use-go-back.js';
import { comparedWords, madeWords, notComparedWords, placeWords, sameWords, sideWords } from './words.js';

const viewOf = (kind: DocumentKind, id: string): KnownRoute => ({ page: kind === 'pose' ? 'asana' : 'sheet', id });

const Differences = ({ name, compared: { original, differences } }: { readonly name: string; readonly compared: Compared }): JSX.Element => (
  <>
    <p>{differences.length === 0 ? sameWords({ name, original }) : comparedWords(original)}</p>
    {differences.length > 0 && <ul class="differences">{differences.map((line) => <li key={line}>{line}</li>)}</ul>}
  </>
);

/** Original and Mine, and in words what is different. */
const Comparison = ({ origin: { name, made, compared, trail: [parent] } }: { readonly origin: OpenOrigin }): JSX.Element | null => {
  if (parent === undefined) return null;
  const { pictures } = compared ?? {};
  return (
    <section class="origin-compared">
      {pictures && <SideBySide place="tile" sides={[{ label: 'Original', work: pictures[0] }, { label: sideWords(made.owner), work: pictures[1] }]} />}
      <h2>What changed</h2>
      {compared === undefined ? <p>{notComparedWords(parent.name)}</p> : <Differences name={name} compared={compared} />}
    </section>
  );
};

/** A parent that is not on this device keeps its name, and leads nowhere. */
const Parent = ({ kind, parent: { id, name, place, by } }: { readonly kind: DocumentKind; readonly parent: PlacedAncestor }): JSX.Element => (
  <li>
    {place === 'away' ? <span class="origin-away">{name}</span> : <a class="page-link" href={formatRoute(viewOf(kind, id))}>{name}</a>}
    <p>{placeWords({ place, by })}</p>
  </li>
);

/** This one first, then what it was made from, the nearest first. */
const Trail = ({ origin: { kind, name, made, trail } }: { readonly origin: OpenOrigin }): JSX.Element => (
  <section class="origin-trail">
    <h2>Where it comes from</h2>
    {trail.length === 0 && made.owner === 'made-here' ? <p>Made from scratch here.</p> : (
      <ol>
        <li><span>{name}</span><p>{madeWords(made, new Date())}</p></li>
        {trail.map((parent, index) => <Parent key={`${index} ${parent.id}`} kind={kind} parent={parent} />)}
      </ol>
    )}
  </section>
);

const Parts = ({ origin, goBack: { goBack: goToOriginal, isBusy } }: { readonly origin: OpenOrigin; readonly goBack: GoBack }): JSX.Element => {
  const { own, compared } = origin;
  return (
    <div class="origin-parts">
      <Comparison origin={origin} />
      <Trail origin={origin} />
      {own && compared && compared.differences.length > 0 && (
        <div class="origin-commands">
          <Button onClick={() => goToOriginal(own, compared)} busy={isBusy} busyLabel="Going back">Go back to the original</Button>
        </div>
      )}
    </div>
  );
};

interface OriginViewProps {
  readonly kind: DocumentKind;
  readonly id: string;
}

interface BodyProps extends Pick<OriginViewProps, 'kind'> {
  readonly answer: ReturnType<typeof useFollowed<OpenOrigin | undefined>>['answer'];
  readonly onRetry: () => void;
  readonly goBack: GoBack;
}

const Body = ({ kind, answer, onRetry, goBack: back }: BodyProps): JSX.Element | null => {
  if (answer === undefined) return null;
  if ('fault' in answer) return <NotOpened fault={answer.fault} onRetry={onRetry} />;
  if (answer.value !== undefined) return <Parts origin={answer.value} goBack={back} />;
  return <NotHere kind={kind} />;
};

const PAGE = 'Origin';

/** Where an asana or a sheet comes from, what is different from its original, and the way back to that. */
export const OriginView = ({ kind, id }: OriginViewProps): JSX.Element => {
  const { answer, retry } = useFollowed(useMemo(() => originLoader(kind, id), [kind, id]));
  const back = useGoBack();
  const { message } = back;
  const heading = useRef<HTMLHeadingElement>(null);
  const name = answer && 'value' in answer ? answer.value?.name : undefined;
  useEffect(() => nameWindow(name === undefined ? PAGE : `${PAGE} of ${name}`), [name]);
  // The pressed button goes away, and the focus would fall out of the page with it. The message and the figures are at the top.
  useEffect(() => {
    if (message?.tone === 'done') heading.current?.focus();
  }, [message]);
  return (
    <div class="origin">
      <header class="origin-head">
        <Toolbar onBack={() => goBack(viewOf(kind, id))} lead={name !== undefined && <p>{PAGE}</p>} />
        <h1 ref={heading} tabIndex={-1}>{name ?? PAGE}</h1>
        <MessagePlace message={message} />
      </header>
      <Body kind={kind} answer={answer} onRetry={retry} goBack={back} />
    </div>
  );
};
