/** Shows a file with the program the desktop has for it. */
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { realpath } from 'node:fs/promises';
import { setTimeout } from 'node:timers/promises';

/** An opener that cannot do it says so at once. One that still runs after this time, in milliseconds, shows the file itself. */
const PATIENCE = 2000;

type End = readonly [code: number | null, signal: string | null];

/** The program goes on when this one ends. */
export const openFile = async (path: string, { patience = PATIENCE }: { readonly patience?: number } = {}): Promise<void> => {
  const opener = process.platform === 'darwin' ? 'open' : 'xdg-open';
  // The whole path, because a name such as `-page.html` would be read as an option.
  const child = spawn(opener, [await realpath(path)], { detached: true, stdio: 'ignore' });
  const ended = (once(child, 'exit') as Promise<[...End]>).catch((cause: unknown) => {
    throw new Error(`--open: cannot start "${opener}" to show ${path}`, { cause });
  });
  const [code, signal] = await Promise.race([ended, setTimeout<End>(patience, [0, null], { ref: false })]);
  child.unref();
  if (code === 0) return;
  throw new Error(`--open: "${opener}" could not show ${path}, it ended with ${signal ?? `error ${code}`}. The file is written: open it yourself.`);
};
