import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import { ICON_FILE, iconSource } from '../../scripts/studio-icons.js';

const SOURCE = fileURLToPath(new URL('../../apps/studio/src/', import.meta.url));

it('the icons of the Studio are those of the pinned Lucide: run `npm run studio:icons`', () => {
  expect(readFileSync(ICON_FILE, 'utf8')).toBe(iconSource());
});

it('each of them is used', () => {
  const text = globSync('**/*.tsx', { cwd: SOURCE }).filter((name) => !name.startsWith('kit/')).map((name) => readFileSync(join(SOURCE, name), 'utf8')).join('\n');
  const isUsed = (name: string): boolean => new RegExp(`(?:icon|name|place)(?:=|: )(?:"|'|\\{[^}]*')${name}["']`).test(text);
  const names = [...iconSource().matchAll(/^ {2}"(.+?)":/gm)].map(([, name = '']) => name);
  expect(names.length).toBeGreaterThan(10);
  expect(names.filter((name) => !isUsed(name))).toEqual([]);
});
