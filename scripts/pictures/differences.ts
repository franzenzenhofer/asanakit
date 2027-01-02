/** Two folders of pictures in, every difference between them out. One step of one colour of one pixel is a difference. */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';

export interface Difference {
  readonly name: string;
  readonly what: string;
}

/** The edges of letters count like everything else. */
const EXACT = { threshold: 0, includeAA: true } as const;

const picturesIn = (folder: string): string[] => readdirSync(folder).filter((name) => name.endsWith('.png')).sort();

const sizeOf = ({ width, height }: PNG): string => `${width} x ${height}`;

interface Compared {
  readonly what: string;
  /** What is different in red, when both have one size. */
  readonly marked?: Buffer;
}

const compare = (before: Buffer, after: Buffer): Compared | undefined => {
  if (before.equals(after)) return undefined;
  const [one, other] = [PNG.sync.read(before), PNG.sync.read(after)];
  if (sizeOf(one) !== sizeOf(other)) return { what: `${sizeOf(one)} px before, ${sizeOf(other)} px after` };
  if (one.data.equals(other.data)) return undefined;
  const marked = new PNG({ width: one.width, height: one.height });
  const count = pixelmatch(one.data, other.data, marked.data, one.width, one.height, EXACT);
  return { what: `${count} of ${one.width * one.height} pixels`, marked: PNG.sync.write(marked) };
};

/** Writes both pictures of each difference into the third folder, and a third one that marks the pixels. */
export const findDifferences = (before: string, after: string, into: string): Difference[] => {
  const [old, now] = [new Set(picturesIn(before)), new Set(picturesIn(after))];
  return [...new Set([...old, ...now])].sort().flatMap((file) => {
    const name = file.slice(0, -'.png'.length);
    if (!now.has(file)) return [{ name, what: 'only before' }];
    if (!old.has(file)) return [{ name, what: 'only after' }];
    const [one, other] = [readFileSync(join(before, file)), readFileSync(join(after, file))];
    const found = compare(one, other);
    if (found === undefined) return [];
    mkdirSync(into, { recursive: true });
    writeFileSync(join(into, `${name}, 1 before.png`), one);
    writeFileSync(join(into, `${name}, 2 after.png`), other);
    if (found.marked !== undefined) writeFileSync(join(into, `${name}, 3 marked.png`), found.marked);
    return [{ name, what: found.what }];
  });
};
