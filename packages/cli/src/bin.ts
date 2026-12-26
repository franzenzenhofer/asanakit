#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { Command } from 'commander';
import { FormatError } from '@franzenzenhofer/asanakit-engine';
import { registerExportCommands } from './commands/export.js';
import { registerInfoCommands } from './commands/info.js';
import { registerRenderCommands } from './commands/render.js';
import { registerViewCommands } from './commands/view.js';
import { refuseRepeats } from './given-options.js';

// Both dist/bin.js and src/bin.ts sit one level below the package.
const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8')) as {
  version: string;
};

/** What a shell reports for a program that ended because nobody read on: 128 plus the number of SIGPIPE. */
const CLOSED_PIPE = 141;

// `asanakit list | head -2` closes the pipe after two lines. Like every other program this one then ends without a
// word, but not with 0: the rest of the work is not done.
for (const stream of [process.stdout, process.stderr]) {
  stream.on('error', (error: NodeJS.ErrnoException) => {
    if (error.code !== 'EPIPE') throw error;
    process.exit(CLOSED_PIPE);
  });
}

const program = new Command();

program
  .name('asanakit')
  .description('Programmatic stick-figure and body-posture visualization for yoga, in 2D and 3D.')
  .version(pkg.version)
  .showHelpAfterError();

registerRenderCommands(program);
registerInfoCommands(program);
registerExportCommands(program);
registerViewCommands(program);
program.commands.forEach(refuseRepeats);

const fail = (error: unknown): never => {
  if (error instanceof FormatError) {
    process.stderr.write(`${error.message}\n`);
  } else {
    process.stderr.write(`asanakit: ${error instanceof Error ? error.message : String(error)}\n`);
  }
  process.exit(1);
};

try {
  await program.parseAsync(process.argv);
} catch (error) {
  fail(error);
}
