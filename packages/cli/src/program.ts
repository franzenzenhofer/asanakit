/** The whole command line, for a shell and for a test that runs it in its own process. */
import { readFile } from 'node:fs/promises';
import { Command, CommanderError } from 'commander';
import { FormatError } from '@franzenzenhofer/asanakit-engine';
import { registerExportCommands } from './commands/export.js';
import { registerInfoCommands } from './commands/info.js';
import { registerRenderCommands } from './commands/render.js';
import { registerViewCommands } from './commands/view.js';
import { refuseRepeats } from './given-options.js';

// Both dist/program.js and src/program.ts sit one level below the package.
const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8')) as {
  version: string;
};

const buildProgram = (): Command => {
  const program = new Command();
  program
    .name('asanakit')
    .description('Programmatic stick-figure and body-posture visualization for yoga, in 2D and 3D.')
    .version(pkg.version)
    .showHelpAfterError()
    .exitOverride();
  registerRenderCommands(program);
  registerInfoCommands(program);
  registerExportCommands(program);
  registerViewCommands(program);
  program.commands.forEach(refuseRepeats);
  return program;
};

const messageOf = (error: unknown): string => {
  if (error instanceof FormatError) return error.message;
  return `asanakit: ${error instanceof Error ? error.message : String(error)}`;
};

/** Does what the arguments say. Gives back what the shell is told when the command ended early, and nothing when it went to its end. */
export const runCommandLine = async (args: readonly string[]): Promise<number | undefined> => {
  try {
    await buildProgram().parseAsync(args, { from: 'user' });
    return undefined;
  } catch (error) {
    // Commander has said its own message, or the help that was asked for.
    if (error instanceof CommanderError) return error.exitCode;
    process.stderr.write(`${messageOf(error)}\n`);
    return 1;
  }
};
