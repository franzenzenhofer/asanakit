/** One exported name as text: its kind and its signature, as the compiler sees them, without comments. */
import ts from 'typescript';
import { declarationOf, type ExportedName, hiddenIn, isType, mentionedIn, ownNames, type Surface } from './api-surface.js';
import { breakLongLine, indented, withSortedUnions } from './api-text.js';

/** The types whose text the compiler has to work out, because their declaration shows a reader nothing. */
export interface WrittenOut {
  /** `z.output<typeof poseSchema>`: made from a value that is not exported. */
  readonly texts: ReadonlyMap<ts.Symbol, string>;
  /** What to put a name for inside another type, the longest first. */
  readonly nameable: readonly { readonly name: string; readonly text: string }[];
}

type Declarations = ReadonlyMap<string, ts.Statement>;

const TYPE_FORMAT =
  ts.NodeBuilderFlags.NoTruncation | ts.NodeBuilderFlags.InTypeAlias | ts.NodeBuilderFlags.MultilineObjectLiterals;

const EMPTY_FILE = ts.createSourceFile('', '', ts.ScriptTarget.Latest);

const NODE_PRINTER = ts.createPrinter({ removeComments: true });

/** What the compiler writes into the `.d.ts` of a file, by the names it declares. */
const declarationsIn = (program: ts.Program, source: ts.SourceFile): Declarations => {
  let text = '';
  program.emit(source, (_path, written) => { text = written; }, undefined, true);
  const { statements } = ts.createSourceFile('declarations.d.ts', text, ts.ScriptTarget.Latest, true);
  return new Map(
    statements.flatMap((statement): [string, ts.Statement][] => {
      if (ts.isVariableStatement(statement)) {
        return statement.declarationList.declarations.map((declaration) => [declaration.name.getText(), statement]);
      }
      const { name } = statement as { name?: ts.Identifier };
      return name === undefined ? [] : [[name.text, statement]];
    }),
  );
};

const typeText = (checker: ts.TypeChecker, { name, symbol }: ExportedName): string => {
  const node = checker.typeToTypeNode(checker.getDeclaredTypeOfSymbol(symbol), undefined, TYPE_FORMAT);
  if (node === undefined) throw new Error(`The compiler cannot write down the type ${name}`);
  const lines = NODE_PRINTER.printNode(ts.EmitHint.Unspecified, node, EMPTY_FILE).split('\n');
  return withSortedUnions(lines.map((line) => line.trim()).join('\n'));
};

/** `(typeof BONE_IDS)[number]`: a list of words, which a written out type repeats wherever it uses one. */
const isVocabulary = (checker: ts.TypeChecker, name: ExportedName): boolean =>
  checker.getDeclaredTypeOfSymbol(name.symbol).isUnion() &&
  mentionedIn(checker, declarationOf(name)).some((symbol) => !isType(symbol));

export const writeOut = (surface: Surface): WrittenOut => {
  const { checker } = surface;
  const aliases = ownNames(surface).filter((name) => ts.isTypeAliasDeclaration(declarationOf(name)));
  const isOpaque = (name: ExportedName): boolean => hiddenIn(surface, name).some((symbol) => !isType(symbol));
  const texts = new Map(aliases.filter(isOpaque).map((name) => [name.symbol, typeText(checker, name)]));
  const nameable = aliases
    .filter((name) => texts.has(name.symbol) || isVocabulary(checker, name))
    .map((name) => ({ name: name.name, text: texts.get(name.symbol) ?? typeText(checker, name) }))
    .sort((a, b) => b.text.length - a.text.length);
  return { texts, nameable };
};

/** A sheet holds poses, and a pose holds props: the inner one is given by its name, so one change is one place in a diff. */
const withNames = (nameable: WrittenOut['nameable'], self: string, text: string): string =>
  nameable
    .filter(({ name, text: inner }) => name !== self && inner.length < text.length)
    .reduce((rest, { name, text: inner }) => rest.replaceAll(`(${inner})`, name).replaceAll(inner, name), text);

export const createPrinter = (surface: Surface, { texts, nameable }: WrittenOut): ((name: ExportedName) => string) => {
  const files = new Map<ts.SourceFile, Declarations>();

  const statementOf = ({ name, symbol }: ExportedName, source: ts.SourceFile): ts.Statement => {
    const inFile = files.get(source) ?? declarationsIn(surface.program, source);
    files.set(source, inFile);
    const statement = inFile.get(symbol.name);
    if (statement === undefined) throw new Error(`The compiler writes no declaration for ${name}`);
    return statement;
  };

  return (exported) => {
    const { name, isValue, symbol } = exported;
    const declaration = declarationOf(exported);
    const from = surface.packageOf(declaration);
    if (from === undefined) throw new Error(`${name} comes from none of our packages`);
    if (from !== surface.own) return `export { ${isValue ? '' : 'type '}${name} } from '${from.name}';`;

    const long = texts.get(symbol);
    if (long !== undefined) return indented(`type ${name} = ${withNames(nameable, name, long)};`);
    const statement = statementOf(exported, declaration.getSourceFile());
    const text = NODE_PRINTER.printNode(ts.EmitHint.Unspecified, statement, statement.getSourceFile());
    return text.replace(/^export (declare )?/, '').split('\n').map(breakLongLine).join('\n');
  };
};
