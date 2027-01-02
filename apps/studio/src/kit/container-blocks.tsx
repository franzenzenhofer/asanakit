import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { Button } from '../ui/button.js';
import { Checkbox } from '../ui/checkbox.js';
import { Dialog } from '../ui/dialog.js';
import { Disclosure } from '../ui/disclosure.js';
import { IconButton } from '../ui/icon-button.js';
import { Icon } from '../ui/icon.js';
import { MessagePlace, type Message } from '../ui/message.js';
import { Toolbar } from '../ui/toolbar.js';
import { TypefaceNotice } from '../ui/typeface-notice.js';

const nothing = (): void => undefined;

const ShareDialog = ({ onClose }: { readonly onClose: () => void }): JSX.Element => {
  const [notes, setNotes] = useState(true);
  return (
    <Dialog
      title="Share"
      onClose={onClose}
      commands={
        <>
          <Button kind="primary" onClick={onClose}>Send link</Button>
          <Button onClick={nothing}>Send file</Button>
        </>
      }
    >
      <h3>Tuesday beginners</h3>
      <p>12 asanas, 2 of your own, 9 notes</p>
      <Checkbox label="Include notes" checked={notes} onToggle={() => setNotes(!notes)} />
      <p>The whole sheet is inside the link. Anyone who has the link can read it.</p>
    </Dialog>
  );
};

const Buttons = (): JSX.Element => {
  const [busy, setBusy] = useState(false);
  return (
    <>
      <Button kind="primary" onClick={nothing}>Edit</Button>
      <Button onClick={nothing}>Add to sheet</Button>
      <Button icon="plus" onClick={nothing}>New sheet</Button>
      <Button kind="primary" icon="share" onClick={nothing} busy busyLabel="Preparing link">Share</Button>
      <Button kind="quiet" onClick={nothing}>Undo</Button>
      <Button kind="quiet" atLimit onClick={nothing}>Redo</Button>
      <Button kind="destructive" onClick={nothing}>Take out</Button>
      <Button kind="link" onClick={nothing}>Make a sheet</Button>
      <Button onClick={nothing} disabled>Redo</Button>
      <Button kind="primary" onClick={nothing} disabled>Print</Button>
      <Button onClick={() => setBusy(!busy)} busy={busy} busyLabel="Preparing PDF">PDF</Button>
      <Button kind="primary" onClick={nothing} busy busyLabel="Preparing PDF">PDF</Button>
      <IconButton icon="plus" label="Add Warrior II to a sheet" onClick={nothing} />
      <IconButton icon="minus" label="Less" onClick={nothing} atLimit />
      <Icon name="grip" />
    </>
  );
};

const SharingDialog = (): JSX.Element => {
  const [isOpen, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Share</Button>
      {isOpen && <ShareDialog onClose={() => setOpen(false)} />}
    </>
  );
};

const BACKUP: Message = { text: 'Last backup 31 days ago', tone: 'decision', actions: [{ label: 'Back up now', run: nothing }] };

const NOT_STORED: Message = {
  text: 'Studio could not store this change. Keep this page open and retry.',
  tone: 'error',
  actions: [{ label: 'Retry', run: nothing }],
};

const OFF_FLOOR: Message = {
  text: 'The left hand does not reach the floor.', tone: 'warning', actions: [{ label: 'Reach down', run: nothing }, { label: 'Let it float', run: nothing, busy: true }],
};

const Messages = (): JSX.Element => {
  const [message, setMessage] = useState<Message>();
  const close = (): void => setMessage(undefined);
  const say = (text: string): void => setMessage({ text, tone: 'done', actions: [{ label: 'Undo', run: close }] });
  return (
    <>
      <Button onClick={() => say('Tuesday beginners is in Recently deleted.')}>Say one</Button>
      <Button onClick={() => say('Thursday slow is in Recently deleted.')}>Say another</Button>
      <MessagePlace message={message} onDismiss={close} />
      <MessagePlace message={BACKUP} />
      <MessagePlace message={OFF_FLOOR} />
      <MessagePlace message={NOT_STORED} />
    </>
  );
};

const Disclosures = (): JSX.Element => {
  const [isOpen, setOpen] = useState(false);
  return (
    <>
      <Disclosure label="More" open={isOpen} onToggle={() => setOpen(!isOpen)}>Seen from, inhale or exhale, note.</Disclosure>
      <Disclosure label="Camera" open onToggle={nothing}>Azimuth and elevation.</Disclosure>
    </>
  );
};

export const ContainerBlocks = (): JSX.Element => (
  <section>
    <Toolbar onBack={nothing}>
      <Button kind="quiet" onClick={nothing}>Undo</Button>
      <Button kind="quiet" onClick={nothing}>Redo</Button>
      <Button kind="primary" onClick={nothing}>Done</Button>
    </Toolbar>
    <Toolbar onBack={nothing} lead={<><h1>Tuesday beginners</h1><a class="page-link" href="#origin">From Hatha Beginner Flow</a></>}>
      <Button kind="primary" onClick={nothing}>Edit</Button>
    </Toolbar>
    <h2>Commands</h2>
    <Buttons />
    <h2>Dialog</h2>
    <SharingDialog />
    <h2>Messages</h2>
    <Messages />
    <Disclosures />
    <h2>Without the typeface</h2>
    <TypefaceNotice onRetry={nothing} />
  </section>
);
