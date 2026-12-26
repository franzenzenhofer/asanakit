import type { NamedFile } from './parcel.js';

/** What came of handing something over. A cancel is no failure: somebody has changed their mind. `reason` is in the words of the browser. */
export type HandOver = 'done' | 'cancelled' | { readonly refused: string };

/** The types of the browser say that all of this is always there. Not every browser has it. */
const device: Partial<Pick<Navigator, 'share' | 'canShare' | 'clipboard'>> = navigator;

/**
 * As a plain text file, because the browsers refuse to share a `.yaml`. Chromium says that it can, and refuses it after the
 * tap, when it is too late to offer something else. Whoever opens the file looks at what is in it and not at its name.
 */
const asShared = ({ name, text }: NamedFile): File => new File([text], `${name}.txt`, { type: 'text/plain' });

const canShare = (data: ShareData): boolean => device.share !== undefined && device.canShare?.(data) === true;

/** What this device can do with a link and a file. It can always save a file. */
export const abilities = (): { readonly sharesLinks: boolean; readonly sharesFiles: boolean; readonly copies: boolean } => ({
  sharesLinks: canShare({ url: location.href }),
  sharesFiles: canShare({ files: [asShared({ name: 'file', text: '' })] }),
  copies: device.clipboard !== undefined,
});

const outcomeOf = async (work: Promise<void>): Promise<HandOver> => {
  try {
    await work;
    return 'done';
  } catch (error) {
    if (!(error instanceof DOMException) && !(error instanceof TypeError)) throw error;
    return error.name === 'AbortError' ? 'cancelled' : { refused: error.message };
  }
};

/** These three go to the browser at once: it opens its dialog and its clipboard only for a tap. */
export const shareLink = (url: string, title: string): Promise<HandOver> => outcomeOf(navigator.share({ title, url }));

export const shareFile = (file: NamedFile): Promise<HandOver> => outcomeOf(navigator.share({ files: [asShared(file)] }));

export const copyLink = (link: string): Promise<HandOver> => outcomeOf(navigator.clipboard.writeText(link));

/** Nobody tells the page whether the file was saved in the end. */
export const saveFile = ({ name, text }: NamedFile): void => {
  const address = URL.createObjectURL(new Blob([text], { type: 'application/yaml' }));
  const link = document.createElement('a');
  link.href = address;
  link.download = name;
  link.click();
  URL.revokeObjectURL(address);
};
