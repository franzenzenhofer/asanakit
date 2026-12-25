/** Programs a script starts, each with the sentence that says what to do when it fails. */
import { spawnSync } from 'node:child_process';

export interface Step {
  readonly command: readonly [string, ...string[]];
  readonly refusal: string;
}

/** Shows everything the program prints and lets it ask questions. */
export const run = (tree: string, { command: [program, ...args], refusal }: Step): void => {
  const { status } = spawnSync(program, args, { cwd: tree, stdio: 'inherit' });
  if (status !== 0) throw new Error(refusal);
};

/** Shows what the program prints only when it fails. */
export const runQuietly = (tree: string, { command: [program, ...args], refusal }: Step): void => {
  const { status, stdout, stderr } = spawnSync(program, args, { cwd: tree, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  if (status !== 0) throw new Error(`${stdout}${stderr}\n${refusal}`);
};

/** The end of every script: a failure is one message and an exit code, without a stack. */
export const reportFailure = (error: unknown): void => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
};
