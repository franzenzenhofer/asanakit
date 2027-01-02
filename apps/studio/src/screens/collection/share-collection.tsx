import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { itemKey, type Collection } from '../../engine/collection-edits.js';
import type { FindSource } from '../../engine/collection-file.js';
import type { CollectionParcels } from '../../share/collection-parcel.js';
import { Button } from '../../ui/button.js';
import { Dialog } from '../../ui/dialog.js';
import { MessagePlace } from '../../ui/message.js';
import { ShareCommands } from '../share/share-commands.js';
import { includedRows, notesWords } from '../share/share-words.js';
import { WhatIsIncluded } from '../share/what-is-included.js';
import type { Member } from '../builder/members.js';
import { holdsWords, noFileWords, withoutWords } from './words.js';

const finder = (members: readonly Member[]): FindSource => {
  const works = new Map(members.flatMap((member) => (member.is === 'here' ? [[itemKey(member.item), member.work.object] as const] : [])));
  return (item) => Promise.resolve(works.get(itemKey(item)));
};

/** Another text for other contents, and the same one when the store only told of a change elsewhere. */
const versionsOf = (members: readonly Member[]): string =>
  members.map((member) => `${itemKey(member.item)} ${member.is === 'here' ? member.work.object.hash : member.is}`).join('\n');

type Outcome = CollectionParcels | 'failed';

interface Packed {
  /** Undefined while the file is made. */
  readonly outcome: Outcome | undefined;
  readonly retry: () => void;
}

/** Made anew when something in it has changed meanwhile: an old file is never handed over. */
const usePacked = (collection: Collection, members: readonly Member[]): Packed => {
  const [outcome, setOutcome] = useState<Outcome>();
  const [attempt, setAttempt] = useState(0);
  const versions = versionsOf(members);
  useEffect(() => {
    let isWanted = true;
    setOutcome(undefined);
    const show = (made: Outcome): void => {
      if (isWanted) setOutcome(made);
    };
    // Packing needs the drawings of the Library, so its code comes with the first dialog.
    import('../../share/collection-parcel.js').then(({ prepareCollection }) => prepareCollection(collection, finder(members))).then(show, (reason: unknown) => {
      console.error('asanakit Studio: no file of a collection could be made.', reason);
      show('failed');
    });
    return (): void => { isWanted = false; };
  }, [collection, versions, attempt]);
  return { outcome, retry: () => setAttempt(attempt + 1) };
};

const FAILED = 'Studio could not prepare the file. Check the connection and try again.';

const READERS = 'All of it is inside the file, also what comes from the Library. Anyone who has the file can read it.';

const troubleOf = (outcome: Outcome | undefined): string | undefined => {
  if (outcome === 'failed') return FAILED;
  return outcome !== undefined && 'fault' in outcome ? noFileWords(outcome.fault) : undefined;
};

/** Trying again helps when a drawing could not be loaded, and never against a file that is too large. */
const canRetry = (outcome: Outcome | undefined): boolean =>
  outcome === undefined || outcome === 'failed' || ('fault' in outcome && outcome.fault.code !== 'file-too-large');

type Ready = Extract<CollectionParcels, { readonly whole: unknown }>;

const readyOf = (outcome: Outcome | undefined): Ready | undefined => (typeof outcome === 'object' && 'whole' in outcome ? outcome : undefined);

interface ContentsProps {
  readonly ready: Ready;
  readonly parcel: Ready['whole'];
  readonly members: readonly Member[];
  readonly withNotes: boolean;
  readonly onToggleNotes: () => void;
}

/** What goes along, and what cannot. */
const Contents = ({ ready, parcel, members, withNotes, onToggleNotes }: ContentsProps): JSX.Element => {
  const names = new Map(members.map(({ item, name }) => [itemKey(item), name]));
  const missing = ready.missing.map((item) => names.get(itemKey(item)) ?? item.id);
  return (
    <>
      <WhatIsIncluded
        counts={`${holdsWords(parcel.included)}, ${notesWords(parcel.included.notes)}`}
        rows={includedRows(parcel)}
        readers={READERS}
        withNotes={ready.withoutNotes && withNotes}
        onToggleNotes={onToggleNotes}
      />
      {missing.length > 0 && <p>{withoutWords(missing)}</p>}
    </>
  );
};

interface ShareCollectionProps {
  readonly collection: Collection;
  readonly members: readonly Member[];
  readonly onClose: () => void;
}

/** Hands a collection to somebody else, as one file. Nothing is sent before a tap, and no server gets it. */
export const ShareCollection = ({ collection, members, onClose }: ShareCollectionProps): JSX.Element => {
  const { outcome, retry } = usePacked(collection, members);
  const [withNotes, setWithNotes] = useState(true);
  const ready = readyOf(outcome);
  const parcel = withNotes ? ready?.whole : ready?.withoutNotes ?? ready?.whole;
  const trouble = troubleOf(outcome);
  const commands = parcel
    ? <ShareCommands key={String(withNotes)} name={collection.name} parcel={parcel} />
    : canRetry(outcome) && <Button kind="primary" onClick={retry} busy={outcome === undefined} busyLabel="Preparing">Retry</Button>;
  return (
    <Dialog title="Share" onClose={onClose} commands={commands}>
      <h3 class="share-name">{collection.name}</h3>
      {ready && parcel && <Contents ready={ready} parcel={parcel} members={members} withNotes={withNotes} onToggleNotes={() => setWithNotes(!withNotes)} />}
      <MessagePlace message={trouble === undefined ? undefined : { text: trouble, tone: 'error', actions: [] }} />
    </Dialog>
  );
};
