import { describe, expect, test } from 'vitest';
import { parseDocument, serializeDocument } from '@franzenzenhofer/asanakit-engine';
import { files } from '@franzenzenhofer/asanakit-library';

/**
 * The library is the first and largest user of the format, so its files are what `serializeDocument` writes and nothing
 * else. After an edit by hand the difference shown here is the text to put into the file.
 */
describe('a bundled file is written as asanakit writes it', () => {
  test.each(files)('$path', ({ path, text }) => {
    expect(text).toBe(serializeDocument(parseDocument(text, path)));
  });
});
