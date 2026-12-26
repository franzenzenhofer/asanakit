import type { JSX, Ref } from 'preact';
import type { DocumentKind } from '../../engine/documents.js';
import type { Source } from '../../engine/work.js';
import { formatRoute } from '../../router.js';
import type { ObjectVersion, StoredObject } from '../../store/record.js';
import { Button } from '../../ui/button.js';
import { ObjectRow } from '../../ui/object-row.js';
import { CoverFigure, coverWords, useCover } from '../my-work/cover.js';
import type { Earlier } from './load-origin.js';
import { NO_VERSIONS, versionWords } from './words.js';

interface EarlierLinkProps {
  readonly kind: DocumentKind;
  readonly source: Source | StoredObject;
}

/** Leads to the versions of an object that was changed at least once. Nothing for one of the Library. */
export const EarlierLink = ({ kind, source }: EarlierLinkProps): JSX.Element | null => {
  if (!('earlierHashes' in source) || source.earlierHashes.length === 0) return null;
  return <a class="page-link" href={formatRoute({ page: kind === 'pose' ? 'asana-versions' : 'sheet-versions', id: source.id })}>Earlier versions</a>;
};

interface RowProps {
  readonly earlier: Earlier;
  readonly onRestore: (version: ObjectVersion) => void;
}

const VersionRow = ({ earlier: { version, work, differences }, onRestore }: RowProps): JSX.Element => {
  const { cover, coverPlace } = useCover(work);
  const [when, missing] = [versionWords(version.changedAt, new Date()), coverWords(cover)];
  return (
    <ObjectRow
      cover={<CoverFigure work={work} cover={cover} />}
      coverPlace={coverPlace}
      name={<span class="object-name">{when}</span>}
      end={<Button onClick={() => onRestore(version)}>Restore<span class="visually-hidden"> the version: {when}</span></Button>}
    >
      {missing !== undefined && <p>{missing}</p>}
      {differences.map((line) => <p key={line}>{line}</p>)}
      {differences.length === 0 && <p>Nothing you can see is different.</p>}
    </ObjectRow>
  );
};

interface EarlierVersionsProps extends Pick<RowProps, 'onRestore'> {
  readonly versions: readonly Earlier[];
  /** For the focus, when somebody came for the versions. */
  readonly heading: Ref<HTMLHeadingElement>;
}

/** What the object was before, each with its day, its figure and what is different, and the way back to it. */
export const EarlierVersions = ({ versions, heading, onRestore }: EarlierVersionsProps): JSX.Element => (
  <section class="origin-versions">
    <h2 ref={heading} tabIndex={-1}>Earlier versions</h2>
    {versions.length === 0 ? <p>{NO_VERSIONS}</p> : (
      <ul class="object-rows">{versions.map((earlier) => <VersionRow key={earlier.version.changedAt} earlier={earlier} onRestore={onRestore} />)}</ul>
    )}
  </section>
);
