import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { expect, test } from 'vitest';

const PACKAGE = fileURLToPath(new URL('../', import.meta.url));

const compilerOptions = (): ts.CompilerOptions => {
  const file = `${PACKAGE}tsconfig.json`;
  const read = ts.readConfigFile(file, (path) => readFileSync(path, 'utf8'));
  return ts.parseJsonConfigFileContent(read.config, ts.sys, PACKAGE).options;
};

/** Every name the module gives out, sorted; one that exists only for the compiler says `type` first. */
const exportedNames = (program: ts.Program, path: string): string[] => {
  const checker = program.getTypeChecker();
  const source = program.getSourceFile(path);
  const module = source === undefined ? undefined : checker.getSymbolAtLocation(source);
  if (module === undefined) throw new Error(`${path} is not a module`);
  const isValue = (symbol: ts.Symbol): boolean => {
    const target = symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
    return (target.flags & ts.SymbolFlags.Value) !== 0;
  };
  return checker
    .getExportsOfModule(module)
    .map((symbol) => (isValue(symbol) ? symbol.name : `type ${symbol.name}`))
    .sort();
};

// Two packages that export the same name take it away from this one without an error. The list shows it.
test('the published package exports exactly the names in api-names.txt', async () => {
  const entries = [
    ['@franzenzenhofer/asanakit', `${PACKAGE}src/index.ts`],
    ['@franzenzenhofer/asanakit/physics', `${PACKAGE}src/physics.ts`],
  ] as const;
  const program = ts.createProgram(entries.map(([, path]) => path), compilerOptions());
  const lists = entries.map(([name, path]) => [`# ${name}`, ...exportedNames(program, path)].join('\n'));
  // A name that comes or goes on purpose: run this test with `-u` and commit the list.
  await expect(`${lists.join('\n\n')}\n`).toMatchFileSnapshot('../api-names.txt');
});
