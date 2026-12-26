import type { JSX } from 'preact';
import { useRef, useState } from 'preact/hooks';
import type { StoredObject } from '../../store/record.js';
import { Button } from '../../ui/button.js';
import { countWords } from '../words.js';
import type { Work } from './cover.js';
import { WorkRow } from './work-row.js';

interface WorkListProps {
  /** What the search has found, all of one kind. */
  readonly works: readonly Work[];
  /** How many there are without the search. */
  readonly total: number;
  /** What one of them is called. */
  readonly word: string;
  readonly onDelete: (objects: readonly StoredObject[]) => void;
}

const lineWords = (shown: number, total: number, word: string): string =>
  (shown === total ? countWords(total, word) : `${shown} of ${countWords(total, word)}`);

/** Asanas or sheets, to open one, or to select some and delete them. */
export const WorkList = ({ works, total, word, onDelete }: WorkListProps): JSX.Element => {
  const line = useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useState<ReadonlySet<string>>();
  // Nothing is deleted that the search hides at the moment.
  const chosen = works.filter(({ object }) => picked?.has(object.id));

  const toggle = (id: string): void => setPicked(new Set(picked?.has(id) ? [...picked].filter((other) => other !== id) : [...picked ?? [], id]));
  const deleteChosen = (): void => {
    onDelete(chosen.map(({ object }) => object));
    setPicked(undefined);
    // The pressed button goes, and the focus must not fall to the top of the page.
    line.current?.focus();
  };

  return (
    <>
      <div ref={line} class="list-line" tabIndex={-1}>
        <p role="status">{picked === undefined ? lineWords(works.length, total, word) : `${chosen.length} selected`}</p>
        {picked !== undefined && <Button key="delete" kind="destructive" disabled={chosen.length === 0} onClick={deleteChosen}>Delete</Button>}
        <Button key="select" kind="quiet" onClick={() => setPicked(picked === undefined ? new Set() : undefined)}>{picked === undefined ? 'Select' : 'Done'}</Button>
      </div>
      <ul class="object-rows">
        {works.map((work) => (
          <WorkRow key={work.object.id} work={work} picked={picked?.has(work.object.id)} onPick={() => toggle(work.object.id)} />
        ))}
      </ul>
    </>
  );
};
