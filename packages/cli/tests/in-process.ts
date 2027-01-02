/**
 * Runs the command line in this process, with everything that somebody who starts it meets: reading the arguments, the help, the messages
 * and the status. A process of its own costs more than most commands, so `tests/cli` starts only as many as the start itself needs.
 */
import { onTestFinished, vi } from 'vitest';
import { runCommandLine } from '../src/program.js';

interface Printed {
  readonly status: number;
  readonly stdout: string;
  readonly stderr: string;
}

/** The output is shared by all that runs here, so await one command before the next. */
export const asanakit = async (...args: string[]): Promise<Printed> => {
  const [stdout, stderr] = [process.stdout, process.stderr].map((stream) => vi.spyOn(stream, 'write').mockReturnValue(true));
  if (stdout === undefined || stderr === undefined) throw new Error('There is no output to listen to.');
  const before = process.exitCode;
  process.exitCode = undefined;
  const restore = (): void => {
    process.exitCode = before;
    stdout.mockRestore();
    stderr.mockRestore();
  };
  onTestFinished(restore);
  try {
    const status = await runCommandLine(args) ?? Number(process.exitCode ?? 0);
    return { status, stdout: stdout.mock.calls.map(([text]) => text).join(''), stderr: stderr.mock.calls.map(([text]) => text).join('') };
  } finally {
    restore();
  }
};
