/** The checksum of zlib over a text, as the four bytes that stand at the end of what is packed: https://www.rfc-editor.org/rfc/rfc1950 */
const checksumOf = (text: Uint8Array): readonly number[] => {
  let [low, high] = [1, 0];
  for (const byte of text) {
    low = (low + byte) % 65521;
    high = (high + low) % 65521;
  }
  return [high >> 8, high & 255, low >> 8, low & 255];
};

/**
 * Throws when anything follows the text in what was packed. The standard has the platform refuse that when it unpacks, but
 * Node 22.13 passes over it in silence, and one text would have many links.
 */
export const assertNothingFollows = (packed: Uint8Array, text: Uint8Array): void => {
  const end = packed.subarray(-4);
  if (!checksumOf(text).every((byte, index) => byte === end[index])) throw new Error('there is more behind the packed text');
};
