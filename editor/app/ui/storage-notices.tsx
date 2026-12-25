import type { JSX } from 'preact';
import { dismissWriteFailure, unreadableFound, WRITE_FAILED, writeFailed } from '../state/storage-notice.js';
import { CloseIcon } from './icons.js';

const UNREADABLE =
  'Some of your saved work could not be read. Nothing was deleted: it is kept on this device, and a backup contains it '
  + '(Sheets, then the menu at the top right).';

const Notice = ({ text, onClose }: { text: string; onClose: () => void }): JSX.Element => (
  <div class="notice" role="alert">
    <p>{text}</p>
    <button class="iconbtn" onClick={onClose} aria-label="Close this message"><CloseIcon /></button>
  </div>
);

/** On every page: trouble with stored work must not wait until the teacher opens a menu. */
export const StorageNotices = (): JSX.Element => (
  <>
    {writeFailed.value && <Notice text={WRITE_FAILED} onClose={dismissWriteFailure} />}
    {unreadableFound.value && <Notice text={UNREADABLE} onClose={() => (unreadableFound.value = false)} />}
  </>
);
