import type { JSX, Ref } from 'preact';
import { useEffect, useMemo, useRef } from 'preact/hooks';
import type { DrawnKind } from '../../engine/documents.js';
import { formatRoute } from '../../router.js';
import type { StoredObject } from '../../store/record.js';
import { Button } from '../../ui/button.js';
import { viewOf } from '../object-route.js';
import { NotHere, NotOpened } from '../sheet/not-opened.js';
import { useFollowed } from '../use-stored.js';
import { EarlierVersions } from './earlier-versions.js';
import { originLoader, type Compared, type OpenOrigin, type PlacedAncestor } from './load-origin.js';
import { NewerNotice } from './newer-notice.js';
import { OriginPage } from './origin-page.js';
import { SideBySide } from './side-by-side.js';
import { replacing, useSteps, type Steps } from './use-steps.js';
import { comparedWords, goneBackWords, madeWords, notComparedWords, placeWords, restoredWords, sameWords, sideWords } from './words.js';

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
const Parent = ({ kind, parent: { id, name, place, by } }: { readonly kind: DrawnKind; readonly parent: PlacedAncestor }): JSX.Element => (
  <li>
    {place === 'away' ? <span class="origin-away">{name}</span> : <a class="page-link" href={formatRoute(viewOf({ kind, id }))}>{name}</a>}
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

interface PartsProps {
  readonly origin: OpenOrigin;
  readonly steps: Steps;
  readonly versionsHeading: Ref<HTMLHeadingElement>;
}

const Parts = ({ origin, steps: { take, isBusy }, versionsHeading }: PartsProps): JSX.Element => {
  const { own, stored, compared, versions } = origin;
  const goBack = (was: StoredObject, { original, back }: Compared): void =>
    take(replacing(was, { ...back, origin: was.origin }, goneBackWords({ name: was.name, original })));
  return (
    <div class="origin-parts">
      <Comparison origin={origin} />
      <Trail origin={origin} />
      {own && compared && compared.differences.length > 0 && (
        <div class="origin-commands">
          <Button onClick={() => goBack(own, compared)} busy={isBusy} busyLabel="Going back">Go back to the original</Button>
        </div>
      )}
      {stored && stored.earlierHashes.length > 0 && (
        <EarlierVersions versions={versions} heading={versionsHeading} onRestore={(version) => take(replacing(stored, version, restoredWords(version.name)))} />
      )}
    </div>
  );
};

interface BodyProps extends Omit<PartsProps, 'origin'> {
  readonly kind: DrawnKind;
  readonly answer: ReturnType<typeof useFollowed<OpenOrigin | undefined>>['answer'];
  readonly onRetry: () => void;
}

const Body = ({ kind, answer, onRetry, ...parts }: BodyProps): JSX.Element | null => {
  if (answer === undefined) return null;
  if ('fault' in answer) return <NotOpened fault={answer.fault} onRetry={onRetry} />;
  return answer.value === undefined ? <NotHere kind={kind} /> : <Parts origin={answer.value} {...parts} />;
};

interface OriginViewProps {
  readonly kind: DrawnKind;
  readonly id: string;
  /** Whether somebody came for the earlier versions. */
  readonly isForVersions: boolean;
}

/** Where an asana or a sheet comes from, what is different from its original, what it was before, and the way back to each. */
export const OriginView = ({ kind, id, isForVersions }: OriginViewProps): JSX.Element => {
  const { answer, retry } = useFollowed(useMemo(() => originLoader(kind, id), [kind, id]));
  const steps = useSteps();
  const versionsHeading = useRef<HTMLHeadingElement>(null);
  const name = answer && 'value' in answer ? answer.value?.name : undefined;
  useEffect(() => {
    if (isForVersions) versionsHeading.current?.focus();
  }, [isForVersions, name !== undefined]);
  return (
    <OriginPage kind={kind} id={id} title="Origin" name={name} message={steps.message}>
      <NewerNotice kind={kind} id={id} />
      <Body kind={kind} answer={answer} onRetry={retry} steps={steps} versionsHeading={versionsHeading} />
    </OriginPage>
  );
};
