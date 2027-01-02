import type { JSX } from 'preact';
import type { Collection } from '../../engine/collection-edits.js';
import { formatRoute } from '../../router.js';
import { Mark } from '../../ui/mark.js';

interface CollectionSourceProps {
  readonly document: Collection;
  /** Whether the collection it was made from can be opened on this device. */
  readonly hasParent: boolean;
}

/** What it was made from. */
export const CollectionSource = ({ document: { derivedFrom: [parent] = [] }, hasParent }: CollectionSourceProps): JSX.Element | null => {
  if (parent === undefined) return null;
  return hasParent
    ? <a class="page-link" href={formatRoute({ page: 'collection', id: parent.id })}>From {parent.name}</a>
    : <Mark words={`From ${parent.name}`} tone="soft" />;
};
