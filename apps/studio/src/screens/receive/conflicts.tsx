import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { listWork } from '../../engine/listed-work.js';
import { chosenFor, CHOICES, type Choice, type Decision, type Incoming, type Item } from '../../remix/import.js';
import type { StoredObject } from '../../store/record.js';
import { Button } from '../../ui/button.js';
import { RadioList } from '../../ui/radio-list.js';
import { CoverFigure, coverWords, useCover, type Pictured } from '../my-work/cover.js';
import { withLibrary } from './with-library.js';
import { choiceWords, theirWords } from './words.js';

export type Asked = Item & { readonly decision: Extract<Decision, { readonly way: 'ask' }> };

export const isAsked = (item: Item): item is Asked => item.decision.way === 'ask';

export const picturedOf = ({ source, hash }: Incoming): Pictured => listWork({ ...source, hash });

const Sample = ({ label, work }: { readonly label: string; readonly work: Pictured }): JSX.Element => {
  const { cover, coverPlace } = useCover(work);
  const missing = coverWords(cover);
  return (
    <figure class="version">
      <span ref={coverPlace} class="version-figure"><CoverFigure work={work} cover={cover} place="sample" /></span>
      <figcaption>{label}{missing !== undefined && `. ${missing}`}</figcaption>
    </figure>
  );
};

/** Undefined while it is compared, and `failed` when that needs the Library and it could not be loaded. */
const useDifferences = (mine: StoredObject, theirs: Incoming): readonly string[] | 'failed' | undefined => {
  const [found, setFound] = useState<readonly string[] | 'failed'>();
  useEffect((): (() => void) => {
    let isWanted = true;
    const show = (differences: readonly string[] | 'failed'): void => {
      if (isWanted) setFound(differences);
    };
    withLibrary(async () => (await import('../../engine/differences.js')).differencesBetween(mine, theirs.source)).then(show, (reason: unknown) => {
      console.error('asanakit Studio: two versions could not be compared.', reason);
      show('failed');
    });
    return () => { isWanted = false; };
  }, [mine.text, theirs.source.text]);
  return found;
};

/** Mine and theirs side by side, and in words what is different. */
const Compared = ({ mine, theirs }: { readonly mine: StoredObject; readonly theirs: Incoming }): JSX.Element => {
  const differences = useDifferences(mine, theirs);
  const their = theirWords(theirs.from);
  return (
    <div class="compared">
      <div class="versions">
        <Sample label="Mine" work={listWork(mine)} />
        <Sample label={their.title} work={picturedOf(theirs)} />
      </div>
      {differences === 'failed' && <p>The differences could not be listed. Check the connection and open this again.</p>}
      {differences !== undefined && differences !== 'failed' && (
        <>
          <p>What is different {their.place}:</p>
          <ul class="differences">{differences.map((line) => <li key={line}>{line}</li>)}</ul>
        </>
      )}
    </div>
  );
};

interface QuestionProps {
  readonly item: Asked;
  readonly choice: Choice | undefined;
  readonly onChoose: (choice: Choice) => void;
  /** Only where the same is asked of others too. */
  readonly onSameForAll?: (() => void) | undefined;
}

/** What to do with something that is here in another version. One answer is chosen from the start, and it loses nothing. */
export const Question = ({ item: { name, incoming, decision: { question, was } }, choice, onChoose, onSameForAll }: QuestionProps): JSX.Element => (
  <div class="question">
    {question === 'both-changed' && <Compared mine={was} theirs={incoming} />}
    <RadioList
      label={`What to do with '${name}'`}
      choices={CHOICES[question].map((value) => ({ value, ...choiceWords(value, { question, name, from: incoming.from }) }))}
      chosen={chosenFor(question, choice)}
      onChoose={onChoose}
    />
    {onSameForAll && <Button onClick={onSameForAll}>Do the same for all</Button>}
  </div>
);
