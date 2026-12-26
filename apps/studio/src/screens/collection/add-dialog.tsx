import type { JSX } from 'preact';
import { useMemo, useState } from 'preact/hooks';
import { itemKey } from '../../engine/collection-edits.js';
import type { DrawnKind } from '../../engine/documents.js';
import { Button } from '../../ui/button.js';
import { Checkbox } from '../../ui/checkbox.js';
import { CloseNames } from '../../ui/close-names.js';
import { Dialog } from '../../ui/dialog.js';
import { Figure } from '../../ui/figure.js';
import { createQuery } from '../../ui/late-query.js';
import { ObjectRow } from '../../ui/object-row.js';
import { SearchField } from '../../ui/search-field.js';
import { Tabs } from '../../ui/tabs.js';
import { CoverFigure, useCover } from '../my-work/cover.js';
import { countWords, OWNER_WORDS } from '../words.js';
import { candidatesOf, findCandidates, type Candidate } from './candidates.js';
import type { MemberWork, Shelves } from './members.js';

interface CandidateRowProps {
  readonly candidate: Candidate;
  readonly isIn: boolean;
  readonly onToggle: (candidate: Candidate) => void;
}

const Choice = ({ candidate, isIn, onToggle }: CandidateRowProps): JSX.Element => (
  <Checkbox label={candidate.name} checked={isIn} onToggle={() => onToggle(candidate)} />
);

const OwnRow = ({ work, ...row }: CandidateRowProps & { readonly work: MemberWork }): JSX.Element => {
  const { cover, coverPlace } = useCover(work);
  const { origin } = row.candidate;
  return (
    <ObjectRow cover={<CoverFigure work={work} cover={cover} />} coverPlace={coverPlace} name={<Choice {...row} />}>
      <p>{origin === 'library' ? 'Library' : OWNER_WORDS[origin]}</p>
    </ObjectRow>
  );
};

const CandidateRow = (row: CandidateRowProps): JSX.Element => {
  const { picture } = row.candidate;
  if ('work' in picture) return <OwnRow {...row} work={picture.work} />;
  const cover = picture.view && <Figure view={picture.view} place="thumb" caption="beside" />;
  return <ObjectRow cover={cover} name={<Choice {...row} />}><p>Library</p></ObjectRow>;
};

const TABS = [{ value: 'sheet', label: 'Sheets' }, { value: 'pose', label: 'Asanas' }] as const;

const NOTHING = { sheet: 'No sheet has this name.', pose: 'No asana has this name.' } as const;

interface AddDialogProps {
  readonly shelves: Pick<Shelves, 'objects' | 'own'>;
  /** What the collection has now, by `itemKey`. */
  readonly keys: ReadonlySet<string>;
  readonly onToggle: (candidate: Candidate) => void;
  readonly onClose: () => void;
}

/** Everything that can go into the collection, with a check for what is in it. It stays open for as many as somebody wants. */
export const AddDialog = ({ shelves, keys, onToggle, onClose }: AddDialogProps): JSX.Element => {
  const [kind, setKind] = useState<DrawnKind>('sheet');
  const [query] = useState(createQuery);
  const asked = query.asked.value;
  const candidates = useMemo(() => candidatesOf(kind, shelves), [kind, shelves]);
  const { found, closest } = useMemo(() => findCandidates(asked, candidates), [asked, candidates]);
  const commands = (
    <>
      <p class="picker-count" role="status">{countWords(keys.size, 'thing')} in this collection</p>
      <Button kind="primary" onClick={onClose}>Done</Button>
    </>
  );
  return (
    <Dialog title="Add sheets and asanas" onClose={onClose} commands={commands}>
      <div class="picker">
        <SearchField label="Search sheets and asanas" value={query.typed.value} onInput={query.ask} />
        <Tabs label="What to add" tabs={TABS} chosen={kind} onChoose={setKind}>
          <div role="status">{found.length === 0 && <p>{NOTHING[kind]}</p>}</div>
          <CloseNames names={closest} onChoose={query.ask} />
          <ul class="object-rows">
            {found.map((candidate) => {
              const key = itemKey(candidate.item);
              return <CandidateRow key={key} candidate={candidate} isIn={keys.has(key)} onToggle={onToggle} />;
            })}
          </ul>
        </Tabs>
      </div>
    </Dialog>
  );
};
