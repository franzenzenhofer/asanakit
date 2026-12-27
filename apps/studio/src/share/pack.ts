/*
 * A text as characters that an address can hold, and back. The way back takes what a stranger made, so it accepts one
 * spelling only, repairs nothing and stops when there is too much.
 */

import { assertNothingFollows } from './checksum.js';

/** Unlike `deflate-raw` it ends with a checksum. Without one, most links with a wrong character open and say something else. */
const FORMAT = 'deflate';

const inBase64Url = (bytes: Uint8Array): string => {
  const binary = Array.from(bytes, (byte) => String.fromCharCode(byte)).join('');
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
};

/** `atob` also takes blanks, and any bits after the last byte. What does not come back the same was not written by us. */
const fromBase64Url = (data: string): Uint8Array<ArrayBuffer> | undefined => {
  if (!/^[\w-]+$/.test(data) || data.length % 4 === 1) return undefined;
  const bytes = Uint8Array.from(atob(data.replaceAll('-', '+').replaceAll('_', '/')), (character) => character.charCodeAt(0));
  return inBase64Url(bytes) === data ? bytes : undefined;
};

/** The browsers pack the same text into different bytes. Nothing depends on that: every one of them unpacks all of them. */
export const pack = async (text: string): Promise<string> => {
  const packed = new Blob([text]).stream().pipeThrough(new CompressionStream(FORMAT));
  return inBase64Url(new Uint8Array(await new Response(packed).arrayBuffer()));
};

/** Why there is no text: it was cut off or changed on its way, or it is larger than anything that was packed here. */
export type UnpackFault = 'damaged' | 'too-large';

export type Unpacked = { readonly text: string } | { readonly fault: UnpackFault };

/** Gives up at the first piece that is too much, so a small text that unpacks to a huge one costs neither memory nor time. */
const readUpTo = async (stream: ReadableStream<Uint8Array<ArrayBuffer>>, limit: number): Promise<Blob | undefined> => {
  const reader = stream.getReader();
  const pieces: Uint8Array<ArrayBuffer>[] = [];
  let size = 0;
  for (let next = await reader.read(); !next.done; next = await reader.read()) {
    size += next.value.length;
    if (size > limit) {
      await reader.cancel();
      return undefined;
    }
    pieces.push(next.value);
  }
  return new Blob(pieces);
};

/** `limit` is in bytes of the text. */
export const unpack = async (data: string, limit: number): Promise<Unpacked> => {
  const bytes = fromBase64Url(data);
  if (bytes === undefined) return { fault: 'damaged' };
  // Outside of the `try`: a browser that cannot unpack at all says nothing about the link.
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream(FORMAT));
  try {
    const whole = await readUpTo(stream, limit);
    if (whole === undefined) return { fault: 'too-large' };
    const text = new Uint8Array(await whole.arrayBuffer());
    assertNothingFollows(bytes, text);
    return { text: new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(text) };
  } catch {
    // This is how the browser says that the bytes are not packed right, or are no text.
    return { fault: 'damaged' };
  }
};
