import type { ComponentChildren, JSX } from 'preact';
import { useState } from 'preact/hooks';
import type { Source } from '../../engine/work.js';
import type { Parcel } from '../../share/parcel.js';
import { Button } from '../../ui/button.js';
import { Dialog } from '../../ui/dialog.js';
import { MessagePlace } from '../../ui/message.js';
import { ShareCommands } from './share-commands.js';
import { countsWords, includedRows, readersWords, whyNotWords } from './share-words.js';
import { useParcels } from './use-parcels.js';
import { WhatIsIncluded } from './what-is-included.js';

/**
 * `about` starts the commands anew: what was said about a link with notes is not true of the one without them. Why a
 * command is missing stands with the commands, where it is seen without scrolling.
 */
const Commands = ({ parcel, name, about }: { readonly parcel: Parcel; readonly name: string; readonly about: string }): JSX.Element => {
  const why = whyNotWords(parcel);
  return (
    <>
      <MessagePlace message={why === undefined ? undefined : { text: why, tone: 'done', actions: [] }} />
      <ShareCommands key={about} name={name} parcel={parcel} />
    </>
  );
};

const FAILED = 'Studio could not prepare the link and the file. Check the connection and try again.';

interface ShareDialogProps {
  readonly name: string;
  /** An asana or a sheet as the store or the library has it. A session that is open is saved before. */
  readonly source: Source;
  readonly onClose: () => void;
  /** What of it is shown at the top. */
  readonly children: ComponentChildren;
}

/** Hands an asana or a sheet to somebody else, as a link or as a file. Nothing is sent before a tap, and no server gets it. */
export const ShareDialog = ({ name, source, onClose, children }: ShareDialogProps): JSX.Element => {
  const { parcels, hasFailed, retry } = useParcels(source);
  const [withNotes, setWithNotes] = useState(true);
  const parcel = (withNotes ? undefined : parcels?.withoutNotes) ?? parcels?.whole;
  const commands = parcel
    ? <Commands about={withNotes ? 'with notes' : 'without notes'} name={name} parcel={parcel} />
    : <Button kind="primary" onClick={retry} busy={!hasFailed} busyLabel="Preparing">Retry</Button>;
  return (
    <Dialog title="Share" onClose={onClose} commands={commands}>
      <h3 class="share-name">{name}</h3>
      {children}
      {parcel && (
        <WhatIsIncluded
          counts={countsWords(parcel.included)}
          rows={includedRows(parcel)}
          readers={readersWords(parcel)}
          withNotes={parcels?.withoutNotes && withNotes}
          onToggleNotes={() => setWithNotes(!withNotes)}
        />
      )}
      <MessagePlace message={hasFailed ? { text: FAILED, tone: 'error', actions: [] } : undefined} />
    </Dialog>
  );
};
