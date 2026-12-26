import { useState } from 'preact/hooks';
import { copyLink, shareFile, shareLink, type HandOver } from '../../share/hand-over.js';
import { saveFile } from '../../share/save-file.js';
import type { NamedFile } from '../../share/parcel.js';
import type { Message } from '../../ui/message.js';

interface HandOverState {
  readonly message: Message | undefined;
  /** The browser did not take the link, so somebody has to copy it by hand. */
  readonly isByHand: boolean;
  readonly sendLink: (link: string, name: string) => void;
  readonly copy: (link: string) => void;
  readonly sendFile: (file: NamedFile) => void;
  readonly save: (file: NamedFile) => void;
  readonly dismiss: () => void;
}

const done = (text: string): Message => ({ text, tone: 'done', actions: [] });

const refused = (text: string, reason: string): Message => ({ text: `${text} The browser says: ${reason}`, tone: 'error', actions: [] });

/** The commands of the dialog, and what is said about the last one. */
export const useHandOver = (): HandOverState => {
  const [message, setMessage] = useState<Message>();
  const [isByHand, setByHand] = useState(false);

  /** `success` is left out where the device itself has shown what happened. */
  const say = async (work: Promise<HandOver>, words: { readonly success?: string; readonly failure: string }): Promise<HandOver> => {
    const outcome = await work;
    if (typeof outcome === 'object') setMessage(refused(words.failure, outcome.refused));
    else setMessage(outcome === 'done' && words.success !== undefined ? done(words.success) : undefined);
    return outcome;
  };
  const handOverLink = async (work: Promise<HandOver>, words: { readonly success?: string; readonly failure: string }): Promise<void> => {
    if (typeof await say(work, words) === 'object') setByHand(true);
  };

  const save = (file: NamedFile): void => {
    saveFile({ name: file.name, content: new Blob([file.text], { type: 'application/yaml' }) });
    setMessage(done(`The browser saves the file as ${file.name}.`));
  };

  return {
    message,
    isByHand,
    sendLink: (link, name) => void handOverLink(shareLink(link, name), { failure: 'The link was not sent. You can copy it below.' }),
    copy: (link) => void handOverLink(copyLink(link), { success: 'The link is copied.', failure: 'The link was not copied. You can copy it by hand below.' }),
    sendFile: (file) => void say(shareFile(file), { failure: 'The file was not sent. Use Download file.' }),
    save,
    dismiss: () => setMessage(undefined),
  };
};
