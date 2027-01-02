import type { ComponentChildren, JSX } from 'preact';
import { useMemo } from 'preact/hooks';
import type { Collection } from '../../engine/collection-edits.js';
import type { Session } from '../../store/session.js';
import { MessagePlace } from '../../ui/message.js';
import { useChanges } from '../my-work/use-changes.js';
import { useStored } from '../use-stored.js';
import { faultWords } from '../words.js';
import { MemberList } from './member-list.js';
import { membersOf, readShelves, type Member, type Shelves } from '../builder/members.js';

interface CollectionContentsProps {
  readonly collection: Collection;
  /** Only where it can be changed. */
  readonly session?: Session<'collection'>;
  readonly onTakenOut?: (names: readonly string[]) => void;
  /** The dialog that lies over them. */
  readonly children: (members: readonly Member[], shelves: Shelves) => ComponentChildren;
}

/** What is in it. The rows need everything this device has, so they come a moment after the name. */
export const CollectionContents = ({ collection: { items }, session, onTakenOut, children }: CollectionContentsProps): JSX.Element | null => {
  const { answer, retry } = useStored(readShelves);
  const shelves = answer && 'value' in answer ? answer.value : undefined;
  const members = useMemo(() => shelves && membersOf(items ?? [], shelves), [items, shelves]);
  const restoring = useChanges();
  if (answer !== undefined && 'fault' in answer) {
    return <MessagePlace message={{ text: faultWords(answer.fault), tone: 'error', actions: [{ label: 'Retry', run: retry }] }} />;
  }
  if (shelves === undefined || members === undefined) return null;
  return (
    <>
      <MessagePlace message={restoring.message} onDismiss={restoring.dismiss} />
      {members.length === 0 ? <p>Nothing is in it yet. Add the sheets and asanas that belong together, such as those of one course.</p> : (
        <MemberList
          members={members}
          session={session}
          onRestore={({ number, object }) => restoring.restore({ numbers: [number], objects: [object] })}
          onTakenOut={(names) => onTakenOut?.(names)}
        />
      )}
      {children(members, shelves)}
    </>
  );
};
