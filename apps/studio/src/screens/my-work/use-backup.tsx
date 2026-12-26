import { useState } from 'preact/hooks';
import { makeBackup } from '../../share/backup.js';
import { saveFile } from '../../share/save-file.js';
import { noteBackup } from '../../store/backup.js';
import { answerFrom } from '../../store/follow.js';
import { objectStore } from '../../store/opened.js';
import { settingsRecord } from '../../store/settings.js';
import type { Message } from '../../ui/message.js';
import { painted } from '../../ui/painted.js';
import { faultWords } from '../words.js';
import { backupDoneWords, backupFaultWords } from './backup-words.js';

interface BackingUp {
  readonly isBusy: boolean;
  /** How the last backup ended. */
  readonly message: Message | undefined;
  readonly dismiss: () => void;
  readonly backUp: () => void;
}

const failed = (text: string): Message => ({ text, tone: 'error', actions: [] });

/** Everything is read from the store now, not taken from the list on the screen, which can be a moment older. */
const backUpAll = async (): Promise<Message> => {
  const work = await answerFrom(async () => ({ ...await (await objectStore()).list(), settings: await settingsRecord() }));
  if ('fault' in work) return failed(faultWords(work.fault));
  const made = await makeBackup(work.value, new Date());
  if ('fault' in made) return failed(backupFaultWords(made.fault));
  saveFile(made.file);
  const noted = await answerFrom(() => noteBackup(made.backup));
  const text = backupDoneWords({ name: made.file.name, unreadable: work.value.unreadable.length, isNoted: 'value' in noted });
  return { text, tone: 'done', actions: [] };
};

export const useBackup = (): BackingUp => {
  const [isBusy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message>();
  const backUp = async (): Promise<void> => {
    setMessage(undefined);
    setBusy(true);
    await painted();
    setMessage(await backUpAll());
    setBusy(false);
  };
  return { isBusy, message, dismiss: () => setMessage(undefined), backUp: () => void backUp() };
};
