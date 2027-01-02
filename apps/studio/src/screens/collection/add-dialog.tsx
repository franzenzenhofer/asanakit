import type { JSX } from 'preact';
import { useMemo, useState } from 'preact/hooks';
import { itemKey } from '../../engine/collection-edits.js';
import type { DrawnKind } from '../../engine/documents.js';
import { Button } from '../../ui/button.js';
import { Checkbox } from '../../ui/checkbox.js';
import { Dialog } from '../../ui/dialog.js';
import { createQuery } from '../../ui/late-query.js';
import { SearchField } from '../../ui/search-field.js';
import { Tabs } from '../../ui/tabs.js';
import { countWords } from '../words.js';
import { CandidateList } from '../builder/candidate-list.js';
import { candidatesOf, type Candidate } from '../builder/candidates.js';
import type { Shelves } from '../builder/members.js';

const TABS = [{ value: 'sheet', label: 'Sheets' }, { value: 'pose', label: 'Asanas' }] as const;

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
  const candidates = useMemo(() => candidatesOf(kind, shelves), [kind, shelves]);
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
          <CandidateList
            kind={kind}
            shelves={candidates}
            query={query}
            nameOf={(candidate) => <Checkbox label={candidate.name} checked={keys.has(itemKey(candidate.item))} onToggle={() => onToggle(candidate)} />}
          />
        </Tabs>
      </div>
    </Dialog>
  );
};
