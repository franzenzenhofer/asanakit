import type { JSX } from 'preact';
import { useRef } from 'preact/hooks';
import { itemCounts, itemKey, placeItem, shiftItems, type Way } from '../../engine/collection-edits.js';
import type { Session } from '../../store/session.js';
import type { DeletedObject } from '../../store/trash.js';
import { Button } from '../../ui/button.js';
import { Grip } from '../../ui/grip.js';
import { IconButton } from '../../ui/icon-button.js';
import { useReorder } from '../../ui/use-reorder.js';
import { MemberRow } from './member-row.js';
import type { Member } from './members.js';
import { useSelecting, type Selecting } from './use-selecting.js';
import { holdsWords } from './words.js';

interface SelectingLineProps {
  readonly selecting: Selecting & { readonly picked: ReadonlySet<string> };
  readonly session: Session<'collection'>;
}

interface LineProps {
  readonly counts: string;
  readonly selecting: Selecting;
  readonly session: Session<'collection'> | undefined;
}

/** The buttons that move a row are the way for a keyboard, and for a hand that cannot drag. */
const SelectingLine = ({ selecting: { picked, said, move, takeOut, end }, session }: SelectingLineProps): JSX.Element => {
  const { document } = session.state;
  const isAtEnd = (way: Way): boolean => shiftItems(document, picked, way) === document;
  return (
    <>
      <p role="status">{said || `${picked.size} selected`}</p>
      <IconButton icon="shut" label="Move up" atLimit={isAtEnd('up')} onClick={() => move('up')} />
      <IconButton icon="open" label="Move down" atLimit={isAtEnd('down')} onClick={() => move('down')} />
      <Button key="remove" kind="destructive" disabled={picked.size === 0} onClick={takeOut}>Remove</Button>
      <Button key="select" kind="quiet" onClick={end}>Done</Button>
    </>
  );
};

/** How much is in it, or what can be done with what is selected. */
const Line = ({ counts, selecting, session }: LineProps): JSX.Element => {
  const { picked, start } = selecting;
  if (picked !== undefined && session !== undefined) return <SelectingLine selecting={{ ...selecting, picked }} session={session} />;
  return (
    <>
      <p role="status">{counts}</p>
      {session && <Button key="select" kind="quiet" onClick={start}>Select</Button>}
    </>
  );
};

interface MemberListProps {
  /** In the order of the collection. */
  readonly members: readonly Member[];
  /** Missing for a received collection, which stays as it came. */
  readonly session: Session<'collection'> | undefined;
  readonly onRestore: (deleted: DeletedObject) => void;
  readonly onTakenOut: (names: readonly string[]) => void;
}

/** What a collection holds: to open, to order by the grip, or to select some and move them or take them out. */
export const MemberList = ({ members, session, onRestore, onTakenOut }: MemberListProps): JSX.Element => {
  const line = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const reorder = useReorder({
    place: list,
    source: () => session?.state.document,
    onDrop: ([row], { index }) => { if (row !== undefined) session?.change((collection) => placeItem(collection, row.index, index)); },
  });
  const takenOut = (names: readonly string[]): void => {
    // The pressed button goes, and the focus must not fall to the top of the page.
    line.current?.focus();
    onTakenOut(names);
  };
  const selecting = useSelecting({ members, session, list, onTakenOut: takenOut });
  const { picked, toggle } = selecting;
  const canDrag = session !== undefined && picked === undefined && members.length > 1;
  return (
    <>
      <div ref={line} class="list-line collection-line" data-selecting={picked !== undefined} tabIndex={-1}>
        <Line counts={holdsWords(itemCounts({ items: members.map(({ item }) => item) }))} selecting={selecting} session={session} />
      </div>
      <ul ref={list} {...reorder} data-reorder class="object-rows collection-items">
        {members.map((member) => {
          const key = itemKey(member.item);
          return <MemberRow key={key} member={member} picked={picked?.has(key)} onPick={() => toggle(key)} onRestore={onRestore} grip={canDrag && <Grip />} />;
        })}
      </ul>
    </>
  );
};
