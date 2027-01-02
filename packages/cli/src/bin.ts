#!/usr/bin/env node
import { runCommandLine } from './program.js';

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

const status = await runCommandLine(process.argv.slice(2));
if (status !== undefined) process.exit(status);
