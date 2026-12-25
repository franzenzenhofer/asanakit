import { readFile } from 'node:fs/promises';
import type { Command } from 'commander';
import { DOCUMENT_KINDS, jsonSchema, libraryListing } from '@franzenzenhofer/asanakit-engine';
import { knownWrong } from '../known-wrong.js';
import { formatReport, lintReport, listText, type Report } from '../reports.js';
import { library, posesToLint } from '../resolve.js';
import { vocabulary } from '../vocabulary.js';
import { printJson } from '../write.js';

interface LibOption {
  readonly lib?: string;
}

/** Prints everything first and only then fails, so that one wrong file hides no other. */
const say = ({ text, failed }: Report): void => {
  process.stdout.write(text);
  if (failed) process.exitCode = 1;
};

const registerList = (program: Command): void => {
  program
    .command('list')
    .description('List the poses and sheets in the library')
    .option('--json', 'machine-readable output')
    .option('--lib <dir>', 'load poses from this directory')
    .action(async ({ json, lib }: LibOption & { readonly json?: boolean }) => {
      const listing = libraryListing(await library(lib));
      if (json === true) printJson(listing);
      else process.stdout.write(listText(listing));
    });
};

const registerValidate = (program: Command): void => {
  program
    .command('validate <files...>')
    .description('Is it written correctly? Check files of any kind (pose, sheet, collection, backup) against the format')
    .action(async (files: string[]) => {
      for (const file of files) say(await formatReport(file, await readFile(file, 'utf8')));
    });
};

const registerLint = (program: Command): void => {
  program
    .command('lint [poses...]')
    .description('Can a body do it? Check poses (ids or files) against the limits of a real body; defaults to the whole library')
    .option('--lib <dir>', 'load poses from this directory, and look up counterposes in it')
    .action(async (refs: string[], { lib }: LibOption) => {
      const { poses, library: { poses: known } } = await posesToLint(refs, lib);
      say(lintReport(poses, known, lib === undefined ? knownWrong(known) : new Set()));
    });
};

const registerFormat = (program: Command): void => {
  program
    .command('schema [kind]')
    .description(`Print the JSON Schema of one kind of document: ${DOCUMENT_KINDS.join(' | ')}`)
    .action((name: string = 'pose') => {
      const kind = DOCUMENT_KINDS.find((known) => known === name);
      if (kind === undefined) throw new Error(`schema: no kind of document is called "${name}". Allowed: ${DOCUMENT_KINDS.join(', ')}`);
      printJson(jsonSchema(kind));
    });
  program
    .command('vocab')
    .description('Print every word the format has a list for: joints, landmarks, muscles, styles, cameras, gazes and more')
    .action(() => {
      printJson(vocabulary);
    });
};

export const registerInfoCommands = (program: Command): void => {
  registerList(program);
  registerValidate(program);
  registerLint(program);
  registerFormat(program);
};
