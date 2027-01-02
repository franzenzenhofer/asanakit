/** What the command line tells a shell that asked for the help, the version, or something that does not exist. */
import { describe, expect, test } from 'vitest';
import { asanakit } from './in-process.js';

describe('asanakit', () => {
  test('--help and --version are no error', async () => {
    expect(await asanakit('--help')).toMatchObject({ status: 0, stdout: expect.stringMatching(/^Usage: asanakit /) as string, stderr: '' });
    expect(await asanakit('--version')).toMatchObject({ status: 0, stdout: expect.stringMatching(/^\d+\.\d+\.\d+\n$/) as string, stderr: '' });
  });

  test.each([
    { given: ['draw'], message: "error: unknown command 'draw'" },
    { given: ['lint', '--loud'], message: "error: unknown option '--loud'" },
    { given: ['render'], message: "error: required option '-o, --out <file>' not specified" },
  ])('$given is an error with the help behind it', async ({ given, message }) => {
    const { status, stdout, stderr } = await asanakit(...given);
    expect({ status, stdout }).toEqual({ status: 1, stdout: '' });
    expect(stderr).toContain(message);
    expect(stderr).toContain('Usage: asanakit');
  });
});
