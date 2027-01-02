/**
 * Types, rules, borders and tests, side by side.
 *
 *   npm run check                       all four. A committed state that passes is remembered, and `npm run deploy` does not check it again
 *   npm run check -- --maxWorkers=8     with more workers for the tests than four, on a machine that does nothing else
 */
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { checkAndRemember } from './checked-tree.js';
import { reportFailure } from './step.js';

const PARTS = ['typecheck', 'lint', 'deps', 'test'] as const;
type Part = (typeof PARTS)[number];

/** Other work goes on beside the check. With a worker for every core all of it gets slower, the check too. */
const WORKERS = ['--maxWorkers=4'];

interface Outcome {
  readonly part: Part;
  readonly isGreen: boolean;
  readonly output: string;
}

const runPart = (tree: string, part: Part, options: readonly string[]): Promise<Outcome> =>
  new Promise((resolve, reject) => {
    const begun = Date.now();
    const child = spawn('npm', ['run', '--silent', part, '--', ...options], { cwd: tree, stdio: ['ignore', 'pipe', 'pipe'] });
    const chunks: Buffer[] = [];
    for (const stream of [child.stdout, child.stderr]) stream.on('data', (chunk: Buffer) => chunks.push(chunk));
    child.on('error', reject);
    child.on('close', (code) => {
      console.log(`${part}: ${code === 0 ? 'green' : 'FAILED'} after ${Math.round((Date.now() - begun) / 1000)} s`);
      resolve({ part, isGreen: code === 0, output: Buffer.concat(chunks).toString('utf8') });
    });
  });

/** All parts run to their end, so one look shows everything that is wrong. */
export const check = (tree: string, testOptions: readonly string[] = WORKERS): Promise<void> =>
  checkAndRemember(tree, async () => {
    const outcomes = await Promise.all(PARTS.map((part) => runPart(tree, part, part === 'test' ? testOptions : [])));
    const red = outcomes.filter(({ isGreen }) => !isGreen);
    if (red.length > 0) throw new Error(red.map(({ part, output }) => `${output}\n${part} failed: fix what it reports above.`).join('\n\n'));
  });

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const options = process.argv.slice(2);
  check(fileURLToPath(new URL('..', import.meta.url)), options.length === 0 ? WORKERS : options).catch(reportFailure);
}
