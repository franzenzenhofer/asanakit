/** Two folders of pictures in, every difference between them out. One step of one colour of one pixel is a difference. */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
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

interface Folders {
  readonly before: string;
  readonly after: string;
  /** Gets both pictures of each difference, and a third one that marks the pixels. */
  readonly into: string;
  /** The names of pictures that only one side has, and may have alone. */
  readonly known: readonly string[];
}

const assertAlone = (known: readonly string[], old: ReadonlySet<string>, now: ReadonlySet<string>): void => {
  for (const name of known) {
    const sides = [old, now].filter((files) => files.has(`${name}.png`)).length;
    if (sides !== 1) throw new Error(`"${name}" is in ${sides === 0 ? 'none' : 'both'} of the two commits, so it cannot be given as a state that only one has.`);
  }
};

/** The pictures with this name of both sides. Each side may have taken it more than once. */
const takesOf = (folders: readonly string[], name: string): Buffer[] =>
  folders.map((folder) => join(folder, `${name}.png`)).filter((file) => existsSync(file)).map((file) => readFileSync(file));

/** A page that looks the same gives the same picture at least once, and one that has changed never does. */
export const wasOnceEqual = (before: readonly string[], after: readonly string[], name: string): boolean => {
  const others = takesOf(after, name);
  return takesOf(before, name).some((one) => others.some((other) => compare(one, other) === undefined));
};

export const findDifferences = ({ before, after, into, known }: Folders): Difference[] => {
  const [old, now] = [new Set(picturesIn(before)), new Set(picturesIn(after))];
  assertAlone(known, old, now);
  return [...new Set([...old, ...now])].sort().flatMap((file) => {
    const name = file.slice(0, -'.png'.length);
    if (known.includes(name)) return [];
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
