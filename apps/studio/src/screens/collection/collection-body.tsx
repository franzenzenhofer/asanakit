import type { JSX } from 'preact';
import { useMemo, useState } from 'preact/hooks';
import { addItem, itemKey, removeItems, type Collection } from '../../engine/collection-edits.js';
import { goTo, type KnownRoute } from '../../router.js';
import type { Session } from '../../store/session.js';
import { Button } from '../../ui/button.js';
import { MessagePlace, type Message } from '../../ui/message.js';
import { useChanges } from '../my-work/use-changes.js';
import { useCloseDialog } from '../use-close-dialog.js';
import { WorkMessages } from '../work/work-messages.js';
import { AddDialog } from './add-dialog.js';
import type { Candidate } from './candidates.js';
import type { ShownCollection } from './collection-head.js';
import { MemberList } from './member-list.js';
import { membersOf, type Shelves } from './members.js';
import { ShareCollection } from './share-collection.js';
import { takenOutWords } from './words.js';

export type CollectionRoute = Extract<KnownRoute, { readonly page: 'collection' | 'collection-add' | 'collection-share' }>;

interface TakenOut {
  readonly names: readonly string[];
  /** The collection right after. As soon as it is another one, there is nothing to say any more. */
  readonly document: Collection;
}

interface NoticeProps extends Pick<ShownCollection, 'state'> {
  readonly session: Session<'collection'>;
  readonly takenOut: TakenOut | undefined;
}

/** What there is to say about a collection of the teacher. */
const Notice = ({ session, state, takenOut }: NoticeProps): JSX.Element => {
  const [seenMove, setSeenMove] = useState<unknown>();
  const deed: Message | undefined = takenOut?.document === state.document
    ? { text: takenOutWords(takenOut.names), tone: 'done', actions: [{ label: 'Undo', run: () => session.undo() }] } : undefined;
  return <WorkMessages session={session} state={state} deed={deed} seenMove={seenMove} onSeenMove={() => setSeenMove(state.moved)} />;
};

interface CollectionBodyProps {
  readonly shown: ShownCollection;
  readonly shelves: Shelves;
  readonly route: CollectionRoute;
}

/** What is in the collection, and the two dialogs that have an address. */
export const CollectionBody = ({ shown, shelves, route }: CollectionBodyProps): JSX.Element => {
  const { work: { editing: session }, state, state: { document } } = shown;
  const members = useMemo(() => membersOf(document.items ?? [], shelves), [document.items, shelves]);
  const [takenOut, setTakenOut] = useState<TakenOut>();
  const restoring = useChanges();
  const close = useCloseDialog({ isOpen: route.page !== 'collection', parent: { page: 'collection', id: route.id } });
  const keys = new Set(members.map(({ item }) => itemKey(item)));
  const toggle = ({ item }: Candidate): void =>
    session?.change((collection) => (keys.has(itemKey(item)) ? removeItems(collection, new Set([itemKey(item)])) : addItem(collection, item)));
  return (
    <>
      {session && <Button kind="primary" onClick={() => goTo({ page: 'collection-add', id: route.id })}>Add sheets and asanas</Button>}
      {session && <Notice session={session} state={state} takenOut={takenOut} />}
      <MessagePlace message={restoring.message} onDismiss={restoring.dismiss} />
      {members.length === 0 ? <p>Nothing is in it yet. Add the sheets and asanas that belong together, such as those of one course.</p> : (
        <MemberList
          members={members}
          session={session}
          onRestore={({ number, object }) => restoring.restore({ numbers: [number], objects: [object] })}
          onTakenOut={(names) => setTakenOut({ names, document: session?.state.document ?? document })}
        />
      )}
      {route.page === 'collection-add' && session && <AddDialog shelves={shelves} keys={keys} onToggle={toggle} onClose={close} />}
      {route.page === 'collection-share' && members.length > 0 && <ShareCollection collection={document} members={members} onClose={close} />}
    </>
  );
};
