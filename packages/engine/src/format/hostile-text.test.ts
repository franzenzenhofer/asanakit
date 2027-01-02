import { expect, it } from 'vitest';
import { FormatError, parseDocument } from './index.js';

/*
 * A text of a stranger, from a link or a file, must not keep a page busy: what is wrong with it is found in a time that grows
 * with its size and not with the square of it. Two sizes are compared, so the speed of the machine does not count. The time is that of the
 * processor for this process, so what else the machine does does not count either.
 */

/** The engine knows nothing of Node, so its types are not here. In microseconds. */
declare const process: { readonly cpuUsage: (since?: CpuUsage) => CpuUsage };
interface CpuUsage {
  readonly user: number;
  readonly system: number;
}

const SHEET = 'asanakit: 4\nkind: sheet\nid: a\nname: A\n';
const POSE = 'asanakit: 4\nkind: pose\nid: a\nname: A\n';
const STEPS = 'sections:\n  - name: S\n    steps:\n';

/** The same line over and over, with another number in each. */
const lines = (size: number, line: (n: number) => string): string =>
  Array.from({ length: Math.ceil(size / line(1000).length) }, (_, n) => line(n)).join('');

const TEXTS: readonly (readonly [string, (size: number) => string])[] = [
  ['a list of things that are no poses', (size) => `${SHEET}poses: [${lines(size, () => '1,')}]\n`],
  ['a list of claims that say nothing', (size) => `${POSE}expect: [${lines(size, () => '{},')}]\n`],
  ['keys that nobody knows', (size) => POSE + lines(size, (n) => `k${n}: 1\n`)],
  ['the same inside a pose of a sheet', (size) => `${SHEET}poses:\n  - id: b\n    name: B\n${lines(size, (n) => `    k${n}: 1\n`)}`],
  ['steps with poses that nobody knows, beside many others', (size) =>
    `${SHEET}poses:\n${lines(size / 2, (n) => `  - id: tree${n}\n`)}${STEPS}${lines(size / 2, (n) => `      - pose: tre${n}x\n`)}`],
  ['one unknown pose in every step, beside many others', (size) =>
    `${SHEET}poses:\n${lines(size / 2, (n) => `  - id: tree${n}\n`)}${STEPS}${lines(size / 2, () => '      - pose: tre\n')}`],
  ['two ids without end', (size) => `${SHEET}poses: [{ id: ${'a'.repeat(size / 2)}b }]\n${STEPS}      - pose: ${'a'.repeat(size / 2)}c\n`],
];

const timeOf = (text: string): number => {
  const start = process.cpuUsage();
  expect(() => parseDocument(text, 'a file')).toThrow(FormatError);
  const { user, system } = process.cpuUsage(start);
  return user + system;
};

/** The shortest of some tries: in one of them the process may also clean up its memory. */
const shortest = (text: string): number => Math.min(...Array.from({ length: 4 }, () => timeOf(text)));

/** Eight times the text takes about 8 times as long, and with the square of the size 64 times. */
it.each(TEXTS)('%s: eight times as much takes no more than twenty times as long', (_, textOf) => {
  const small = shortest(textOf(3000));
  expect(shortest(textOf(24_000)) / small).toBeLessThan(20);
});
