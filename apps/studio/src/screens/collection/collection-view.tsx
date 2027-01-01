import type { JSX } from 'preact';
import { useEffect, useMemo } from 'preact/hooks';
import { goTo, pageOf, type KnownRoute } from '../../router.js';
import { Button } from '../../ui/button.js';
import { nameWindow } from '../../ui/name-window.js';
import { useWide } from '../../ui/use-wide.js';
import { ObjectHead } from '../sheet/sheet-head.js';
import { useCloseDialog } from '../use-close-dialog.js';
import { useFollowed } from '../use-stored.js';
import { EditButton } from '../work/edit-button.js';
import { Unopened } from '../work/unopened.js';
import { CollectionContents } from './collection-contents.js';
import { CollectionSource } from './collection-source.js';
import { collectionLoader, type ShownCollection } from './open-collection.js';
import { ShareCollection } from './share-collection.js';

export type CollectionRoute = Extract<KnownRoute, { readonly page: 'collection' | 'collection-share' }>;

const Facts = ({ stored: { origin }, document, hasParent }: ShownCollection): JSX.Element => (
  <>
    {origin === 'received' && <p class="sheet-fact">Shared with you</p>}
    <CollectionSource document={document} hasParent={hasParent} />
  </>
);

const Commands = ({ document: { id, items = [] } }: ShownCollection): JSX.Element => (
  <>
    <EditButton kind="collection" id={id} />
    <Button onClick={() => goTo({ page: 'collection-share', id })} disabled={items.length === 0}>Share</Button>
  </>
);

/** Sheets and asanas that belong together, in an order: to look at, to open and to hand on. */
export const CollectionView = ({ route }: { readonly route: CollectionRoute }): JSX.Element => {
  const { page, id } = route;
  const { answer, retry } = useFollowed(useMemo(() => collectionLoader(id), [id]));
  const shown = answer && 'value' in answer ? answer.value : undefined;
  const isWide = useWide();
  const title = shown?.document.name ?? pageOf({ page: 'collection', id }).title;
  useEffect(() => nameWindow(page === 'collection' ? title : `${pageOf(route).title} ${title}`), [title, page]);
  const close = useCloseDialog({ isOpen: page === 'collection-share', parent: { page: 'collection', id } });
  return (
    <div class="collection">
      <ObjectHead
        title={title} facts={shown && <Facts {...shown} />} commands={shown && <Commands {...shown} />}
        message={undefined} isWide={isWide} parent={{ page: 'my-work' }}
      />
      {answer && <Unopened kind="collection" answer={answer} onRetry={retry} />}
      {shown && (
        <CollectionContents collection={shown.document}>
          {(members) => page === 'collection-share' && members.length > 0 && <ShareCollection collection={shown.document} members={members} onClose={close} />}
        </CollectionContents>
      )}
    </div>
  );
};
