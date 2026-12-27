import { chmod, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { openFile } from './open-file.js';

/** A busy computer can take seconds until a new program starts, so a test that waits for its end must not hurry. */
const LONG = { patience: 60_000 };

let folder: string;
const at = (name: string): string => join(folder, name);

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'cli-open-'));
  await writeFile(at('-page.html'), 'a page');
  vi.stubEnv('PATH', folder);
});

afterEach(async () => {
  vi.unstubAllEnvs();
  await rm(folder, { recursive: true });
});

/** The opener of this desktop does this: a real program, under both names that asanakit asks for. */
const openerThat = async (does: string): Promise<void> => {
  for (const name of ['open', 'xdg-open']) {
    await writeFile(at(name), `#!/bin/sh\n${does}\n`);
    await chmod(at(name), 0o755);
  }
};

test('the program gets the whole path, so that no name is an option', async () => {
  await openerThat(`printf %s "$1" > '${at('shown')}'`);
  await openFile(at('-page.html'), LONG);
  expect(await readFile(at('shown'), 'utf8')).toBe(await realpath(at('-page.html')));
});

test('a program that ends with an error is told, with where the page is', async () => {
  await openerThat('exit 4');
  await expect(openFile(at('-page.html'), LONG)).rejects.toThrow(/^--open: "(open|xdg-open)" could not show .*-page\.html, it ended with error 4\. The file is written: open it yourself\.$/);
});

test('a program that was stopped is told as well', async () => {
  await openerThat('kill -TERM $$');
  await expect(openFile(at('-page.html'), LONG)).rejects.toThrow('it ended with SIGTERM.');
});

test('nobody waits for a program that stays open', async () => {
  await openerThat(`/bin/sleep 5; echo closed > '${at('closed')}'`);
  await openFile(at('-page.html'), { patience: 50 });
  await expect(readFile(at('closed'))).rejects.toThrow('ENOENT');
});

test('a computer without such a program is told', async () => {
  await expect(openFile(at('-page.html'), LONG)).rejects.toThrow(/^--open: cannot start "(open|xdg-open)" to show /);
});
