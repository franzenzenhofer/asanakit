/** What the printing commands refuse. What they print is tested on the CLI itself, in `tests/cli/info.test.ts`. */
import { Command } from 'commander';
import { expect, test } from 'vitest';
import { registerInfoCommands } from './info.js';

const run = async (...args: string[]): Promise<void> => {
  const program = new Command();
  registerInfoCommands(program);
  await program.parseAsync(args, { from: 'user' });
};

test.each([
  { args: ['schema', 'sheet'], message: 'schema takes "pose" or "sequence", not "sheet"' },
  { args: ['lint', 'nowhere'], message: 'No pose file or library id "nowhere"' },
  { args: ['lint', 'README.md', '--lib', 'packages/library/poses'], message: '--lib: no effect on README.md, because a pose file is read as it is' },
  { args: ['list', '--lib', 'no/such/folder'], message: /ENOENT.*no\/such\/folder/ },
  { args: ['validate', 'no/such.pose.yaml'], message: /ENOENT.*no\/such\.pose\.yaml/ },
])('$args is an error that says why', async ({ args, message }) => {
  await expect(run(...args)).rejects.toThrow(message);
});
