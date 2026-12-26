/** Names of files that Windows, macOS, iOS and Android all take as they are. */

/** What Windows or macOS refuses, and what nobody can see: control characters, and marks that turn the direction of a name around. */
const REFUSED = /[<>:"/\\|?*\p{Cc}\u200B\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/gu;

/** Windows keeps these for devices, whatever ending they have. */
const DEVICE = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?=\.|$)/i;

/** Disks take 255 bytes. This leaves room for a page number, the ending, and the " (1)" a browser adds. */
const LONGEST = 180;

/** For a name of which nothing is left. */
const NAMELESS = 'asanakit';

const bytesOf = (text: string): number => new TextEncoder().encode(text).length;

const shortened = (name: string): string => {
  let short = '';
  for (const { segment } of new Intl.Segmenter().segment(name)) {
    if (bytesOf(short + segment) > LONGEST) break;
    short += segment;
  }
  return short;
};

/** Umlauts and Sanskrit letters stay: every system of today takes them, and a teacher looks for the name they gave. */
export const fileName = (name: string, ending: string): string => {
  const allowed = name.normalize('NFC').replace(REFUSED, ' ').replace(/\s+/g, ' ');
  const trimmed = shortened(allowed.replace(/^[. ]+/, '')).replace(/[. ]+$/, '');
  return `${(trimmed || NAMELESS).replace(DEVICE, '$1_')}.${ending}`;
};
