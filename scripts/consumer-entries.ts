/** What somebody can import from a package, read from its manifest, so that no entry can be left out of a check. */

export interface PackedPackage {
  readonly name: string;
  readonly exports: Readonly<Record<string, string | Readonly<Record<string, string>>>>;
  readonly bin?: Readonly<Record<string, string>>;
  /** The paths in its tarball. */
  readonly files: readonly string[];
}

interface Entry {
  /** What stands in an import: the package and the way to the entry. */
  readonly specifier: string;
  /** Whether it is code with types. Any other entry is a file that is read. */
  readonly isModule: boolean;
}

/** While the packages are developed a name leads to the source, which is not in a tarball. */
const SOURCE = 'asanakit-source';

const targetsOf = (target: string | Readonly<Record<string, string>>): string[] =>
  typeof target === 'string' ? [target] : Object.entries(target).filter(([condition]) => condition !== SOURCE).map(([, path]) => path);

/** The part of a path that `*` stands for in the first file that fits, or nothing when no file does. */
const firstFit = (files: readonly string[], target: string): string | undefined => {
  const [start = '', end = ''] = target.split('*');
  return files.find((path) => path.startsWith(start) && path.endsWith(end))?.slice(start.length);
};

/** Every file that the manifest names and the tarball lacks. */
export const missingFiles = ({ exports, bin = {}, files }: PackedPackage): string[] =>
  [...Object.values(exports).flatMap(targetsOf), ...Object.values(bin)]
    .map((path) => path.replace(/^\.\//, ''))
    .filter((path) => (path.includes('*') ? firstFit(files, path) === undefined : !files.includes(path)));

/** Every entry of a package; for a pattern such as `./poses/*` the first file that fits it. */
export const entriesOf = ({ name, exports, files }: PackedPackage): Entry[] =>
  Object.entries(exports).map(([way, target]) => ({
    specifier: `${name}${way.slice(1)}`.replace('*', firstFit(files, targetsOf(target)[0]?.replace(/^\.\//, '') ?? '') ?? '*'),
    isModule: typeof target !== 'string',
  }));

/** A program that imports every module, and finds every other file. An entry without types or without a name in it stops it. */
export const programFor = (packages: readonly PackedPackage[]): string => {
  const entries = packages.flatMap(entriesOf);
  const modules = entries.filter(({ isModule }) => isModule).map(({ specifier }) => specifier);
  const others = entries.filter(({ isModule }) => !isModule).map(({ specifier }) => specifier);
  return `import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
${modules.map((specifier, index) => `import * as entry${index} from '${specifier}';`).join('\n')}

const modules: Readonly<Record<string, object>> = {
${modules.map((specifier, index) => `  '${specifier}': entry${index},`).join('\n')}
};
for (const [name, names] of Object.entries(modules)) if (Object.keys(names).length === 0) throw new Error(\`\${name} exports nothing\`);
const files: readonly string[] = ${JSON.stringify(others)};
for (const name of files) if (readFileSync(fileURLToPath(import.meta.resolve(name))).length === 0) throw new Error(\`\${name} is empty\`);
console.log(\`\${Object.keys(modules).length} modules and \${files.length} other files\`);
`;
};
