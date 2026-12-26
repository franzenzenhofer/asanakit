import { FormatError, parseAuthoredPose, parseAuthoredSheet } from '@franzenzenhofer/asanakit-engine';
import { loadPose } from '../state/doc.js';
import { importSheet } from '../state/sheet-doc.js';
import { fileMessage, linkMessage } from '../state/unopened.js';
import { decodeShare } from './share.js';

export type OpenableKind = 'pose' | 'sheet';

/** The document in a text from outside becomes the one being worked on. A text that is none changes nothing. */
const open = async (kind: OpenableKind, text: string, name: string): Promise<void> => {
  if (kind === 'pose') loadPose(parseAuthoredPose(text, name));
  else await importSheet(parseAuthoredSheet(text, name));
};

export interface SharedLink {
  readonly kind: OpenableKind;
  readonly data: string;
}

/** The page that shows what the link brought, or in plain words why it brought nothing. */
export type OpenedLink = { readonly page: 'editor' | 'sheet' } | { readonly message: string };

export const openLink = async ({ kind, data }: SharedLink): Promise<OpenedLink> => {
  try {
    await open(kind, await decodeShare(data), 'shared link');
    return { page: kind === 'pose' ? 'editor' : 'sheet' };
  } catch (error) {
    console.error('[asanakit] unreadable share link', error);
    return { message: linkMessage(error) };
  }
};

/** Opens a file or a pasted text. The error is for the person who chose it, and `subject` is what they know it by. */
export const openText = async (kind: OpenableKind, text: string, subject: string): Promise<void> => {
  try {
    await open(kind, text, subject);
  } catch (error) {
    throw error instanceof FormatError ? new Error(fileMessage(error, subject), { cause: error }) : error;
  }
};
