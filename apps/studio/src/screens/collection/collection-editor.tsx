import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { addItem, itemKey, removeItems, type Collection } from '../../engine/collection-edits.js';
import { goTo, type KnownRoute } from '../../router.js';
import { Button } from '../../ui/button.js';
import type { Message } from '../../ui/message.js';
import { useCloseDialog } from '../use-close-dialog.js';
import { Unopened } from '../work/unopened.js';
import { useOpenWork } from '../work/use-work.js';
import { WorkMessages } from '../work/work-messages.js';
import { AddDialog } from './add-dialog.js';
import type { Candidate } from '../builder/candidates.js';
import { CollectionContents } from './collection-contents.js';
import { CollectionHead, type ChangedCollection } from './collection-head.js';
import { collectionDesk } from './open-collection.js';
import { takenOutWords } from './words.js';

export type CollectionEditorRoute = Extract<KnownRoute, { readonly page: 'collection-edit' | 'collection-add' }>;

interface TakenOut {
  readonly names: readonly string[];
  /** The collection right after. As soon as it is another one, there is nothing to say any more. */
  readonly document: Collection;
}

interface BodyProps {
  readonly open: ChangedCollection;
  readonly route: CollectionEditorRoute;
}

/** What is in the collection, and the dialog that adds to it, which has an address. */
const Body = ({ open: { work: { session }, state, state: { document } }, route: { page, id } }: BodyProps): JSX.Element => {
  const [takenOut, setTakenOut] = useState<TakenOut>();
  const [seenMove, setSeenMove] = useState<unknown>();
  const close = useCloseDialog({ isOpen: page === 'collection-add', parent: { page: 'collection-edit', id } });
  const keys = new Set((document.items ?? []).map(itemKey));
  const toggle = ({ item }: Candidate): void =>
    session.change((collection) => (keys.has(itemKey(item)) ? removeItems(collection, new Set([itemKey(item)])) : addItem(collection, item)));
  const deed: Message | undefined = takenOut?.document === document
    ? { text: takenOutWords(takenOut.names), tone: 'done', actions: [{ label: 'Undo', run: () => session.undo() }] } : undefined;
  return (
    <>
      <Button kind="primary" onClick={() => goTo({ page: 'collection-add', id })}>Add sheets and asanas</Button>
      <WorkMessages session={session} state={state} deed={deed} seenMove={seenMove} onSeenMove={() => setSeenMove(state.moved)} />
      <CollectionContents collection={document} session={session} onTakenOut={(names) => setTakenOut({ names, document: session.state.document })}>
        {(_, shelves) => page === 'collection-add' && <AddDialog shelves={shelves} keys={keys} onToggle={toggle} onClose={close} />}
      </CollectionContents>
    </>
  );
};

/** Changes a collection of the teacher. One that was received stays as it is: the first change makes a copy. */
export const CollectionEditor = ({ route }: { readonly route: CollectionEditorRoute }): JSX.Element => {
  const { answer, retry, open, title } = useOpenWork(route, collectionDesk);
  return (
    <div class="collection">
      <CollectionHead title={title} open={open} id={route.id} />
      {answer && <Unopened kind="collection" answer={answer} onRetry={retry} />}
      {open && <Body open={open} route={route} />}
    </div>
  );
};
