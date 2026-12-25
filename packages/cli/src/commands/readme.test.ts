/** The README of the repository tells what the command line can do. It has to be all of it, and nothing else. */
import { readFile } from 'node:fs/promises';
import { Command } from 'commander';
import { expect, test } from 'vitest';
import { registerExportCommands } from './export.js';
import { registerInfoCommands } from './info.js';
import { registerRenderCommands } from './render.js';
import { registerViewCommands } from './view.js';

const readme = await readFile(new URL('../../../../README.md', import.meta.url), 'utf8');
const [, chapter = ''] = /\n## CLI\n([^]*?)\n## /.exec(readme) ?? [];

const program = new Command();
for (const register of [registerRenderCommands, registerInfoCommands, registerExportCommands, registerViewCommands]) register(program);

const unique = (words: Iterable<string>): string[] => [...new Set(words)].sort();

test('the table has every command and no other', () => {
  const told = [...chapter.matchAll(/^\| `asanakit ([a-z]+)/gm)].map(([, name = '']) => name);
  expect(unique(told)).toEqual(unique(program.commands.map((command) => command.name())));
});

test('the chapter names every option and no other', () => {
  const told = [...chapter.matchAll(/--[a-z][a-z-]*/g)].map(([option]) => option);
  const offered = program.commands.flatMap(({ options }) => options.map(({ long }) => long ?? ''));
  // The table shows `-o`, the short form of `--out`.
  expect(unique(told)).toEqual(unique(offered).filter((option) => option !== '--out'));
});
