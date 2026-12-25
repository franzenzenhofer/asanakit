import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { apiReports } from '../../scripts/api-report.js';

const reports = apiReports();
const PACKAGES = new URL('../../packages/', import.meta.url);

const HOW_TO_UPDATE =
  'The public API differs from the committed report. If that is wanted, run `npm run api:update` and commit the file. ' +
  'If not, a name was exported, dropped or changed by accident';

const committed = (file: string): string => {
  try {
    return readFileSync(file, 'utf8');
  } catch (cause) {
    throw new Error(`${file} is missing. Write it with: npm run api:update`, { cause });
  }
};

test('every package has a report', () => {
  expect(reports).toHaveLength(readdirSync(PACKAGES).length);
});

test.each(reports)('$package exports exactly what its api.md says', ({ file, text }) => {
  expect(text, HOW_TO_UPDATE).toBe(committed(file));
});

// Without the name nobody can write the type down, and the report could change without showing it.
test.each(reports)('$package exports every type of its own that its exports mention', ({ unnamed }) => {
  expect(unnamed, 'Export these types from the entry too').toEqual([]);
});

// With `export *` a new helper becomes public without anybody deciding it.
test.each(reports.flatMap(({ sources }) => sources))('%s names each of its exports', (source) => {
  expect(readFileSync(source, 'utf8')).not.toMatch(/^export \*/m);
});
