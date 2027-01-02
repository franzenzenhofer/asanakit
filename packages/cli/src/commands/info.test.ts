/** The printing commands in this process. `tests/info.test.ts` has the whole command line around them. */
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Command } from 'commander';
import { jsonSchema } from '@franzenzenhofer/asanakit-engine';
import { expect, onTestFinished, test, vi } from 'vitest';
import { registerInfoCommands } from './info.js';

const run = async (...args: string[]): Promise<void> => {
  const program = new Command();
  registerInfoCommands(program);
  await program.parseAsync(args, { from: 'user' });
};

test.each([
  { args: ['schema', 'poem'], message: 'schema: no kind of document is called "poem". Allowed: pose, sheet, collection, backup' },
  { args: ['lint', 'nowhere'], message: 'No pose file or library id "nowhere"' },
  { args: ['list', '--lib', 'no/such/folder'], message: /ENOENT.*no\/such\/folder/ },
  { args: ['validate', 'no/such.pose.yaml'], message: /ENOENT.*no\/such\.pose\.yaml/ },
])('$args is an error that says why', async ({ args, message }) => {
  await expect(run(...args)).rejects.toThrow(message);
});

/** What a command prints, and whether it fails. */
const printed = async (...args: string[]): Promise<{ readonly text: string; readonly failed: boolean }> => {
  const out = vi.spyOn(process.stdout, 'write').mockReturnValue(true);
  const before = process.exitCode;
  process.exitCode = undefined;
  try {
    await run(...args);
    return { text: out.mock.calls.join(''), failed: process.exitCode === 1 };
  } finally {
    process.exitCode = before;
    out.mockRestore();
  }
};

test('list prints a line for each pose, and with --json all its names', async () => {
  expect((await printed('list')).text).toMatch(/^navasana +Boat Pose {2}Nāvāsana$/m);
  const { poses } = JSON.parse((await printed('list', '--json')).text) as { poses: { id: string; name: string }[] };
  expect(poses).toContainEqual(expect.objectContaining({ id: 'navasana', name: 'Boat Pose' }));
});

test('lint says whether a body can do it, and only then fails', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'info-'));
  onTestFinished(() => rm(folder, { recursive: true }));
  const broken = join(folder, 'broken.pose.yaml');
  await writeFile(broken, 'asanakit: 4\nkind: pose\nid: broken\nname: Broken\nfigure: { joints: { shinL: -60 } }\n');
  expect(await printed('lint', 'tadasana')).toEqual({ text: 'ok    tadasana\n\n1/1 poses sound\n', failed: false });
  const { text, failed } = await printed('lint', broken, 'tadasana');
  expect(text).toMatch(/^FAIL {2}broken: [^]*ok {4}tadasana\n\n1\/2 poses sound\n$/);
  expect(failed).toBe(true);
});

test('schema and vocab print what they are asked for', async () => {
  expect(JSON.parse((await printed('schema', 'sheet')).text)).toEqual(jsonSchema('sheet'));
  expect(JSON.parse((await printed('schema')).text)).toEqual(jsonSchema('pose'));
  expect(JSON.parse((await printed('vocab')).text)).toHaveProperty('styles');
});
