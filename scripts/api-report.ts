/**
 * The API reports: everything a package gives out, as text, committed as `packages/<name>/api.md`.
 *
 *   npm run api:update     write what the packages export now
 *
 * The compiler reads the source that every entry in a package's `exports` leads to, so a new entry has its report
 * without being listed anywhere. The test only compares: a name or a signature that comes, goes or changes is a
 * line in a diff that somebody has to want.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { createPrinter, writeOut, type WrittenOut } from './api-printer.js';
import { type ExportedName, hiddenIn, isType, ownNames, type SourcePackage, type Surface, surfaceOf } from './api-surface.js';

const PACKAGES = fileURLToPath(new URL('../packages/', import.meta.url));

/** How one entry of `exports` says where its source is. A plain path leads to files that hold no names for a program. */
type Target = string | { readonly 'asanakit-source': string };

interface Entry {
  /** What a consumer writes in an import. */
  readonly specifier: string;
  readonly target: Target;
}

interface Package extends SourcePackage {
  readonly entries: readonly Entry[];
}

export interface ApiReport {
  readonly package: string;
  /** The committed file. */
  readonly file: string;
  /** The files behind its entries. */
  readonly sources: readonly string[];
  readonly text: string;
  /** Types of the package that an exported name mentions, but that no consumer can name. */
  readonly unnamed: readonly string[];
}

const readPackage = (directory: string): Package => {
  const folder = join(PACKAGES, directory);
  const { name, exports } = JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8')) as {
    readonly name: string;
    readonly exports: Readonly<Record<string, Target>>;
  };
  const entries = Object.entries(exports).map(([path, target]) => ({ specifier: name + path.slice(1), target }));
  return { name, folder, entries };
};

/** The settings of the one package that also has code for browsers: they know the types of a page and of Node. */
const compilerOptions = (): ts.CompilerOptions => {
  const folder = join(PACKAGES, 'three');
  const { config } = ts.readConfigFile(join(folder, 'tsconfig.json'), (path) => ts.sys.readFile(path)) as { config: unknown };
  const { options } = ts.parseJsonConfigFileContent(config, ts.sys, folder);
  return { ...options, noEmit: false, emitDeclarationOnly: true, removeComments: true };
};

const sourceOf = ({ folder }: Package, { target }: Entry): string | null =>
  typeof target === 'string' ? null : join(folder, target['asanakit-source']);

const sourcesOf = (pack: Package): string[] =>
  pack.entries.map((entry) => sourceOf(pack, entry)).filter((source) => source !== null);

const count = (number: number, what: string): string => `${number} ${what}${number === 1 ? '' : 's'}`;

const describeFiles = ({ specifier, target }: Entry): string =>
  `## ${specifier}\n\nFiles, not a module: ${typeof target === 'string' ? target : target['asanakit-source']}\n`;

const describeModule = (
  { specifier }: Entry,
  names: readonly ExportedName[],
  print: (name: ExportedName) => string,
): string => {
  const values = names.filter(({ isValue }) => isValue);
  const types = names.filter(({ isValue }) => !isValue);
  const block = [...values, ...types].map(print).join('\n');
  return `## ${specifier}\n\n${count(values.length, 'value')}, ${count(types.length, 'type')}\n\n\`\`\`ts\n${block}\n\`\`\`\n`;
};

/** The types of the package that its exported names mention and that no entry exports. */
const unnamedIn = (surface: Surface, { texts }: WrittenOut): string[] => {
  const hidden = ownNames(surface).flatMap((name) =>
    hiddenIn(surface, name).filter((symbol) => isType(symbol) || !texts.has(name.symbol)),
  );
  return [...new Set(hidden.map(({ name }) => name))].sort();
};

const reportOf = (program: ts.Program, packages: readonly Package[], pack: Package): ApiReport => {
  const sources = sourcesOf(pack);
  const surface = surfaceOf(program, packages, pack, sources);
  const writtenOut = writeOut(surface);
  const print = createPrinter(surface, writtenOut);
  const entries = pack.entries.map((entry) => {
    const names = surface.entries.get(sourceOf(pack, entry) ?? '');
    return names === undefined ? describeFiles(entry) : describeModule(entry, names, print);
  });
  const head = `# What ${pack.name} exports\n\nWritten by \`npm run api:update\` from the types. Do not edit.\n`;
  return {
    package: pack.name,
    file: join(pack.folder, 'api.md'),
    sources,
    text: [head, ...entries].join('\n'),
    unnamed: unnamedIn(surface, writtenOut),
  };
};

/** One program for all packages: they share most of their files, and reading them is what takes the time. */
export const apiReports = (): ApiReport[] => {
  const packages = readdirSync(PACKAGES).sort().map(readPackage);
  const program = ts.createProgram(packages.flatMap(sourcesOf), compilerOptions());
  return packages.map((pack) => reportOf(program, packages, pack));
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const { file, text } of apiReports()) {
    writeFileSync(file, text);
    console.log(`wrote ${file}`);
  }
}
