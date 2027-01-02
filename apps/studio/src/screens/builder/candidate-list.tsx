import type { ComponentChildren, JSX } from 'preact';
import { useMemo } from 'preact/hooks';
import { itemKey } from '../../engine/collection-edits.js';
import type { DrawnKind } from '../../engine/documents.js';
import { CloseNames } from '../../ui/close-names.js';
import { Figure } from '../../ui/figure.js';
import type { LateQuery } from '../../ui/late-query.js';
import { ObjectRow } from '../../ui/object-row.js';
import { OwnerMark } from '../../ui/owner-mark.js';
import { CoverFigure, useCover } from '../my-work/cover.js';
import { findCandidates, type Candidate, type CandidateShelves } from './candidates.js';
import type { MemberWork } from './members.js';

interface CandidateRowProps {
  readonly candidate: Candidate;
  /** The name, as the button or the check box that picks it. */
  readonly name: ComponentChildren;
}

const OwnRow = ({ work, name, candidate: { item: { kind }, origin } }: CandidateRowProps & { readonly work: MemberWork }): JSX.Element => {
  const { cover, coverPlace } = useCover(work);
  return (
    <ObjectRow cover={<CoverFigure work={work} cover={cover} />} coverPlace={coverPlace} name={name}>
      {origin === 'library' ? <p>Library</p> : <OwnerMark of={{ kind, origin, name: work.name, from: work.from }} />}
    </ObjectRow>
  );
};

const CandidateRow = (row: CandidateRowProps): JSX.Element => {
  const { picture } = row.candidate;
  if ('work' in picture) return <OwnRow {...row} work={picture.work} />;
  const cover = picture.view && <Figure view={picture.view} place="thumb" caption="beside" />;
  return <ObjectRow cover={cover} name={row.name}><p>Library</p></ObjectRow>;
};

const NOTHING = { sheet: 'No sheet has this name.', pose: 'No asana has this name.' } as const;

interface CandidateListProps {
  readonly kind: DrawnKind;
  readonly shelves: CandidateShelves;
  readonly query: LateQuery;
  readonly nameOf: (candidate: Candidate) => ComponentChildren;
}

/** What a search finds among the sheets or the asanas of the teacher and of the Library, or all of them. */
export const CandidateList = ({ kind, shelves, query, nameOf }: CandidateListProps): JSX.Element => {
  const asked = query.asked.value;
  const { found, closest } = useMemo(() => findCandidates(asked, shelves), [asked, shelves]);
  return (
    <>
      <div role="status">{found.length === 0 && <p>{NOTHING[kind]}</p>}</div>
      <CloseNames names={closest} onChoose={query.ask} />
      <ul class="object-rows">
        {found.map((candidate) => <CandidateRow key={itemKey(candidate.item)} candidate={candidate} name={nameOf(candidate)} />)}
      </ul>
    </>
  );
};
