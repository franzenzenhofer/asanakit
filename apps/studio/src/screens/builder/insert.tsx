import type { JSX } from 'preact';
import { useMemo, useState } from 'preact/hooks';
import { pressed } from '../../ui/button.js';
import { Dialog } from '../../ui/dialog.js';
import { createQuery } from '../../ui/late-query.js';
import { MessagePlace } from '../../ui/message.js';
import { SearchField } from '../../ui/search-field.js';
import { CandidateList } from '../collection/candidate-list.js';
import { candidatesOf, type Candidate } from '../collection/candidates.js';
import { readShelves } from '../collection/members.js';
import { useStored } from '../use-stored.js';
import { faultWords } from '../words.js';
import { InsertParts } from './insert-parts.js';
import type { Inserting } from './use-inserting.js';
import { INSERT_TITLES } from './words.js';

const NO_WORK = { objects: [], own: new Map() } as const;

interface SheetChoiceProps extends Pick<Inserting, 'purpose' | 'id' | 'onClose'> {
  readonly onPick: (sheet: Candidate) => void;
}

/** The sheets of the teacher, also those that were received, and those of the Library. */
const SheetChoice = ({ purpose, id, onPick, onClose }: SheetChoiceProps): JSX.Element | null => {
  const [query] = useState(createQuery);
  const { answer, retry } = useStored(readShelves);
  const shelves = useMemo(() => {
    const { own, library } = candidatesOf('sheet', answer && 'value' in answer ? answer.value : NO_WORK);
    return { own: purpose === 'start' ? [] : own.filter(({ item }) => item.id !== id), library };
  }, [answer, purpose, id]);
  return (
    <Dialog title={INSERT_TITLES[purpose]} onClose={onClose}>
      <div class="picker">
        <SearchField label="Search sheets" value={query.typed.value} onInput={query.ask} />
        <MessagePlace message={answer && 'fault' in answer ? { text: faultWords(answer.fault), tone: 'error', actions: [{ label: 'Retry', run: retry }] } : undefined} />
        {/* Until the sheets of the teacher are there nothing is shown, because they would push the others away under a finger. */}
        {answer && (
          <CandidateList
            kind="sheet"
            shelves={shelves}
            query={query}
            nameOf={(sheet) => <button type="button" class="object-name" onClick={pressed(() => onPick(sheet))}>{sheet.name}</button>}
          />
        )}
      </div>
    </Dialog>
  );
};

/** Takes sections or single steps from another sheet: first which sheet, then what of it and where it goes. */
export const InsertDialog = (props: Inserting): JSX.Element => {
  const [source, setSource] = useState<Candidate>();
  if (source === undefined) return <SheetChoice {...props} onPick={setSource} />;
  return <InsertParts {...props} source={{ id: source.item.id, name: source.name, origin: source.origin }} onBack={() => setSource(undefined)} />;
};
