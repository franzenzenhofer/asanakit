import { packSheet, serializeSheet, type PoseLibrary, type SheetSpecInput } from '@franzenzenhofer/asanakit-engine';

/** URL-fragment sharing: deflate-raw + base64url. No server, no tracking. */

const B64_URL_UNSAFE = { '+': '-', '/': '_' } as const;
const B64_URL_SAFE = { '-': '+', _: '/' } as const;

/** A link longer than this stops being pasteable; fall back to a file. */
export const SHARE_URL_BUDGET = 7500;

const pipe = async (bytes: Uint8Array<ArrayBuffer>, stream: CompressionStream | DecompressionStream): Promise<Uint8Array<ArrayBuffer>> => {
  const readable = new Blob([bytes]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(readable).arrayBuffer());
};

export const encodeShare = async (text: string): Promise<string> => {
  const deflated = await pipe(new TextEncoder().encode(text), new CompressionStream('deflate-raw'));
  let binary = '';
  for (const byte of deflated) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/[+/]/g, (c) => B64_URL_UNSAFE[c as keyof typeof B64_URL_UNSAFE]).replace(/=+$/, '');
};

export const decodeShare = async (data: string): Promise<string> => {
  const binary = atob(data.replace(/[-_]/g, (c) => B64_URL_SAFE[c as keyof typeof B64_URL_SAFE]));
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  const inflated = await pipe(bytes, new DecompressionStream('deflate-raw'));
  return new TextDecoder().decode(inflated);
};

/**
 * The link to a sheet, with every pose in it as long as that fits. In a longer one the library poses are only named, each
 * with the hash of its content: the reader's app has them, and notices when its own are not the same any more.
 */
export const sheetLink = async (sheet: SheetSpecInput, library: PoseLibrary, origin: string): Promise<string | undefined> => {
  const linkTo = async (content: SheetSpecInput): Promise<string> => `${origin}/#/s/${await encodeShare(serializeSheet(content))}`;
  const whole = await linkTo(sheet);
  if (whole.length <= SHARE_URL_BUDGET) return whole;
  const pinned = await linkTo(await packSheet(sheet, 'pins', library));
  return pinned.length <= SHARE_URL_BUDGET ? pinned : undefined;
};
