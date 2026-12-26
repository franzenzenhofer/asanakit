import type { ComponentChildren, JSX } from 'preact';
import { itemCounts } from '../../engine/collection-edits.js';
import { listWork } from '../../engine/listed-work.js';
import { chosenFor, type Choice, type Item } from '../../remix/import.js';
import { formatRoute } from '../../router.js';
import type { StoredObject } from '../../store/record.js';
import { ObjectRow } from '../../ui/object-row.js';
import { holdsWords } from '../collection/words.js';
import { CoverFigure, coverWords, useCover, type Pictured } from '../my-work/cover.js';
import { viewOf } from '../object-route.js';
import { isAsked, picturedOf, Question, type Asked } from './conflicts.js';
import type { Contents } from './load-file.js';
import { decisionWords, refusalWords } from './words.js';

export const keyOf = ({ kind, id }: Pick<Item, 'kind' | 'id'>): string => `${kind} ${id}`;

interface RowProps {
  readonly work: Pictured;
  readonly name: ComponentChildren;
  readonly children?: ComponentChildren;
}

const Row = ({ work, name, children }: RowProps): JSX.Element => {
  const { cover, coverPlace } = useCover(work);
  const missing = coverWords(cover);
  return (
    <ObjectRow cover={<CoverFigure work={work} cover={cover} />} coverPlace={coverPlace} name={name}>
      {work.items !== undefined && <p>{holdsWords(itemCounts({ items: work.items }))}</p>}
      {missing !== undefined && <p>{missing}</p>}
      {children}
    </ObjectRow>
  );
};

/** By `keyOf`. Of what is not in it, the first answer counts. */
export type Choices = ReadonlyMap<string, Choice>;

interface PlanProps {
  readonly contents: Contents;
  readonly choices: Choices;
  readonly onChoose: (choices: Choices) => void;
}

/** A row for each object of a file: what happens to it, or the question what should. */
export const Plan = ({ contents: { items, unopened }, choices, onChoose }: PlanProps): JSX.Element => {
  const choose = (some: readonly Asked[], choice: Choice): void => onChoose(new Map([...choices, ...some.map((item) => [keyOf(item), choice] as const)]));
  const ask = (item: Asked): JSX.Element => {
    const { question } = item.decision;
    const alike = items.filter(isAsked).filter(({ decision }) => decision.question === question);
    const choice = choices.get(keyOf(item));
    const sameForAll = (): void => choose(alike, chosenFor(question, choice));
    return <Question item={item} choice={choice} onChoose={(chosen) => choose([item], chosen)} onSameForAll={alike.length > 1 ? sameForAll : undefined} />;
  };
  return (
    <ul class="object-rows">
      {items.map((item) => (
        <Row key={keyOf(item)} work={picturedOf(item.incoming)} name={<h2 class="object-name">{item.name}</h2>}>
          <p>{decisionWords(item)}</p>
          {isAsked(item) && ask(item)}
        </Row>
      ))}
      {unopened.map((one) => (
        <ObjectRow key={keyOf(one)} cover={null} name={<h2 class="object-name">{one.name}</h2>}><p class="row-fault">{refusalWords(one.fault)}</p></ObjectRow>
      ))}
    </ul>
  );
};

/** What My work has now, each with the way to it. */
export const StoredRows = ({ objects }: { readonly objects: readonly StoredObject[] }): JSX.Element => (
  <ul class="object-rows">
    {objects.map((object) => <Row key={keyOf(object)} work={listWork(object)} name={<a class="object-name" href={formatRoute(viewOf(object))}>{object.name}</a>} />)}
  </ul>
);
