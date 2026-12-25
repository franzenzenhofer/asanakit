/** Which names the entries of one package give out, and what those names mention. */
import ts from 'typescript';

export interface SourcePackage {
  readonly name: string;
  readonly folder: string;
}

export interface ExportedName {
  readonly name: string;
  /** Whether it exists when the program runs. The rest is there for the compiler only. */
  readonly isValue: boolean;
  /** What the name stands for, through every `export ... from`. */
  readonly symbol: ts.Symbol;
}

export interface Surface {
  readonly program: ts.Program;
  readonly checker: ts.TypeChecker;
  /** Which of our packages a declaration belongs to. */
  readonly packageOf: (node: ts.Node) => SourcePackage | undefined;
  readonly own: SourcePackage;
  /** By the source file of the entry, sorted by name. */
  readonly entries: ReadonlyMap<string, readonly ExportedName[]>;
}

export const declarationOf = ({ name, symbol }: ExportedName): ts.Declaration => {
  const [declaration] = symbol.declarations ?? [];
  if (declaration === undefined) throw new Error(`Nothing declares ${name}`);
  return declaration;
};

export const isType = (symbol: ts.Symbol): boolean => (symbol.flags & ts.SymbolFlags.Type) !== 0;

const targetOf = (checker: ts.TypeChecker, symbol: ts.Symbol): ts.Symbol =>
  symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;

const exportsOf = (program: ts.Program, path: string): ExportedName[] => {
  const checker = program.getTypeChecker();
  const source = program.getSourceFile(path);
  const module = source === undefined ? undefined : checker.getSymbolAtLocation(source);
  if (module === undefined) throw new Error(`${path} is not a module`);
  return checker
    .getExportsOfModule(module)
    .map((exported) => {
      const symbol = targetOf(checker, exported);
      return { name: exported.name, symbol, isValue: (symbol.flags & ts.SymbolFlags.Value) !== 0 };
    })
    .sort((a, b) => (a.name < b.name ? -1 : 1));
};

/** The surface of `own`, whose entries are `sources`. A name from another one of `packages` is only handed on. */
export const surfaceOf = (
  program: ts.Program,
  packages: readonly SourcePackage[],
  own: SourcePackage,
  sources: readonly string[],
): Surface => ({
  program,
  checker: program.getTypeChecker(),
  packageOf: (node) => packages.find(({ folder }) => node.getSourceFile().fileName.startsWith(`${folder}/`)),
  own,
  entries: new Map(sources.map((source) => [source, exportsOf(program, source)])),
});

/** The names that this package declares itself. */
export const ownNames = ({ entries, packageOf, own }: Surface): ExportedName[] =>
  [...entries.values()].flat().filter((name) => packageOf(declarationOf(name)) === own);

/** What a declaration mentions: types by name, and the values behind a `typeof`. The body of a function is its inside. */
export const mentionedIn = (checker: ts.TypeChecker, node: ts.Node): ts.Symbol[] => {
  if (ts.isBlock(node)) return [];
  const name = ts.isTypeReferenceNode(node) ? node.typeName
    : ts.isExpressionWithTypeArguments(node) ? node.expression
    : ts.isTypeQueryNode(node) ? node.exprName
    : undefined;
  const found = name === undefined ? undefined : checker.getSymbolAtLocation(name);
  const inside: ts.Symbol[] = [];
  ts.forEachChild(node, (child) => { inside.push(...mentionedIn(checker, child)); });
  return found === undefined ? inside : [targetOf(checker, found), ...inside];
};

/** What a name mentions of its own package that a consumer cannot name. */
export const hiddenIn = ({ checker, entries, packageOf, own }: Surface, name: ExportedName): ts.Symbol[] => {
  const known = new Set([...entries.values()].flat().map(({ symbol }) => symbol));
  return mentionedIn(checker, declarationOf(name)).filter((symbol) => {
    const [declaration] = symbol.declarations ?? [];
    if (declaration === undefined || ts.isTypeParameterDeclaration(declaration)) return false;
    return packageOf(declaration) === own && !known.has(symbol);
  });
};
