import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SCHEMA_FOLDER, schemaFiles } from '../../scripts/write-schemas.js';

// The four addresses are a promise to whoever writes files, so they are spelled out here.
const PUBLISHED = ['pose', 'sheet', 'collection', 'backup'].map((kind) => `https://asanakit.franzai.com/schema/${kind}-v3.json`);

describe('the published schemas', () => {
  it('say that they are at these addresses', () => {
    expect(schemaFiles().map(({ address }) => address)).toEqual(PUBLISHED);
  });

  it.each(schemaFiles())('$name is committed as the engine gives it: npm run schema:update writes it', async ({ name, text }) => {
    expect(await readFile(join(SCHEMA_FOLDER, name), 'utf8')).toBe(text);
  });
});
