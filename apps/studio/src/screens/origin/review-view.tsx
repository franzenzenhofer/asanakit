import type { JSX } from 'preact';
import { useMemo } from 'preact/hooks';
import type { DrawnKind } from '../../engine/documents.js';
import { declineOf, takingOf } from '../../remix/pins.js';
import { pageOf } from '../../router.js';
import type { StoredObject } from '../../store/record.js';
import { Button } from '../../ui/button.js';
import { MessagePlace } from '../../ui/message.js';
import { NotHere, NotOpened } from '../sheet/not-opened.js';
import { useFollowed } from '../use-stored.js';
import { kindWord, notLoadedWords } from '../words.js';
import { reviewLoader, type Review, type Reviewed } from './load-newer.js';
import { OriginPage } from './origin-page.js';
import { seenAlike, TwoFigures } from './side-by-side.js';
import { replacing, useSteps, type Step, type Steps } from './use-steps.js';
import { declinedWords, takenWords } from './words.js';

const using = async (own: StoredObject, { drawing }: Reviewed): Promise<Step> =>
  replacing(own, await takingOf(own, drawing), takenWords(drawing.name));

const keeping = (own: StoredObject, { drawing }: Reviewed): Step => ({
  change: declineOf(own, drawing), words: declinedWords(drawing.name),
  undo: (stored) => ({ do: 'decline', was: stored, declined: own.declined ?? [] }),
});

const Figures = ({ kind, reviewed: { before, after, style } }: { readonly kind: DrawnKind; readonly reviewed: Reviewed }): JSX.Element => {
  const [old, next] = seenAlike([before, after].map((work) => work?.pose && { pose: work.pose, hash: work.object.hash, ...(style === undefined ? {} : { style }) }));
  return (
    <TwoFigures
      place="tile"
      isAsana
      figures={[
        { label: kind === 'sheet' ? 'In this sheet' : 'Now', view: old, missing: before === undefined ? 'This drawing could not be loaded' : undefined },
        { label: 'Newer', view: next },
      ]}
    />
  );
};

const Words = ({ reviewed: { before, differences, problems } }: { readonly reviewed: Reviewed }): JSX.Element => (
  <>
    {differences.length > 0 && <ul class="differences">{differences.map((line) => <li key={line}>{line}</li>)}</ul>}
    {before !== undefined && differences.length === 0 && <p>Nothing you can see is different.</p>}
    {problems.length > 0 && (
      <div class="review-problems">
        <p>The body check found something in the newer one:</p>
        <ul class="differences">{problems.map((line) => <li key={line}>{line}</li>)}</ul>
      </div>
    )}
  </>
);

interface ItemProps {
  readonly kind: DrawnKind;
  readonly own: StoredObject;
  readonly reviewed: Reviewed;
  readonly steps: Steps;
}

const Item = ({ kind, own, reviewed, steps: { take, isBusy } }: ItemProps): JSX.Element => {
  const { drawing: { name, as, from }, isKept } = reviewed;
  const whose = <span class="visually-hidden"> for {name}</span>;
  return (
    <section class="review-item">
      {kind === 'sheet' && <h2>{name}</h2>}
      {as === 'base' && <p>Made from '{from}', which has a newer drawing. What is different in '{name}' is kept.</p>}
      <Figures kind={kind} reviewed={reviewed} />
      <Words reviewed={reviewed} />
      {isKept && <p>You keep the one you have.</p>}
      <div class="review-commands">
        <Button onClick={() => take(using(own, reviewed))} busy={isBusy}>Use new{whose}</Button>
        {!isKept && <Button onClick={() => take(keeping(own, reviewed))} busy={isBusy}>Keep{whose}</Button>}
      </div>
    </section>
  );
};

const Items = ({ kind, review: { own, reviewed }, steps, onRetry }: BodyProps & { readonly review: Review }): JSX.Element => {
  const missing = reviewed.filter(({ before }) => before === undefined).map(({ drawing }) => drawing.name);
  return (
    <div class="review-items">
      {missing.length > 0 && <MessagePlace message={{ text: notLoadedWords(missing), tone: 'error', actions: [{ label: 'Retry', run: onRetry }] }} />}
      {reviewed.length === 0 && <p>There is no newer drawing for this {kindWord(kind)}.</p>}
      {reviewed.map((one) => <Item key={one.drawing.id} kind={kind} own={own} reviewed={one} steps={steps} />)}
    </div>
  );
};

interface BodyProps {
  readonly kind: DrawnKind;
  readonly steps: Steps;
  readonly onRetry: () => void;
}

type Answer = ReturnType<typeof useFollowed<Review | 'not-own' | undefined>>['answer'];

const Body = ({ answer, ...props }: BodyProps & { readonly answer: Answer }): JSX.Element | null => {
  if (answer === undefined) return null;
  if ('fault' in answer) return <NotOpened fault={answer.fault} onRetry={props.onRetry} />;
  if (answer.value === undefined) return <NotHere kind={props.kind} />;
  if (answer.value === 'not-own') return <p>This {kindWord(props.kind)} is not yours, so it stays as it is. Your first change with Edit makes a copy.</p>;
  return <Items review={answer.value} {...props} />;
};

/** The old drawing and the newer one of each asana, and the choice between them. */
export const ReviewView = ({ kind, id }: { readonly kind: DrawnKind; readonly id: string }): JSX.Element => {
  const { answer, retry } = useFollowed(useMemo(() => reviewLoader(kind, id), [kind, id]));
  const steps = useSteps();
  const review = answer && 'value' in answer && answer.value !== 'not-own' ? answer.value : undefined;
  const { title } = pageOf({ page: kind === 'pose' ? 'asana-review' : 'sheet-review', id });
  return (
    <OriginPage kind={kind} id={id} title={title} name={review?.own.name} message={steps.message}>
      <Body kind={kind} answer={answer} steps={steps} onRetry={retry} />
    </OriginPage>
  );
};
