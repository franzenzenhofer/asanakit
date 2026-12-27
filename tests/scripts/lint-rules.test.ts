import { ESLint } from 'eslint';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const REPO = fileURLToPath(new URL('../../', import.meta.url));

/** The real rules. Only text is linted, under the name of a file that exists, because the rules about types need its project. */
const eslint = new ESLint({ cwd: REPO });

const SOURCE = 'packages/library/src/index.ts';
const SHAPE = "type Shape = { kind: 'dot' } | { kind: 'box'; side: number };\n";
const SYNTAX = 'no-restricted-syntax';
const SWITCH = '@typescript-eslint/switch-exhaustiveness-check';
const LENGTH = 'max-lines-per-function';

/** A function of so many lines, its first and its last one included. */
const functionOf = (lines: number): string =>
  `export const count = (): void => {\n${"  console.log('one');\n".repeat(lines - 2)}};\n`;

/** What each convention refuses: the rule that must speak, and the text. */
const REFUSED = [
  ['a default export', SYNTAX, 'const one = 1;\nexport default one;\n'],
  ['a default export by another name', SYNTAX, 'const one = 1;\nexport { one as default };\n'],
  ['a boolean parameter', SYNTAX, 'export const draw = (x: number, dashed: boolean): number => (dashed ? x : 0);\n'],
  ['an optional boolean parameter', SYNTAX, 'export function draw(x: number, dashed?: boolean): number { return dashed === true ? x : 0; }\n'],
  ['a parameter that is true by default', SYNTAX, 'export const draw = (x: number, dashed = true): number => (dashed ? x : 0);\n'],
  ['a parameter that may be a boolean', SYNTAX, 'export const draw = (x: number, dashed: boolean | undefined): number => (dashed === true ? x : 0);\n'],
  ['a boolean parameter in the type of a callback', SYNTAX, 'export interface Slider { readonly onChange: (value: number, done: boolean) => void }\n'],
  ['a boolean parameter of a method', SYNTAX, 'export interface Slider { change(value: number, done: boolean): void }\n'],
  ['the path of a URL as the path of a file', SYNTAX, 'export const here = new URL(import.meta.url).pathname;\n'],
  ['the same for a file beside this one', SYNTAX, "export const other = new URL('./other.ts', import.meta.url).pathname;\n"],
  ['a comment about work left over', 'no-warning-comments', '// Later, a TODO: the other side.\nexport const one = 1;\n'],
  ['a switch that forgets a case', SWITCH, `${SHAPE}export const size = (shape: Shape): number => {\n  switch (shape.kind) {\n    case 'dot': return 0;\n  }\n  return 1;\n};\n`],
  ['a function of 31 lines', LENGTH, functionOf(31)],
] as const;

/** The good form of the same things. */
const ACCEPTED = [
  ['a named export', 'export const one = 1;\n'],
  ['a boolean in an options object', 'export const draw = (x: number, { dashed }: { readonly dashed: boolean }): number => (dashed ? x : 0);\n'],
  ['a function that gives a boolean', 'export const isDot = (value: unknown): value is 0 => value === 0;\n'],
  ['a callback of somebody else that brings a boolean', 'export const texts = [true, false].map((on) => String(on));\n'],
  ['a comment that says why', '// Zero, because a dot has no side.\nexport const one = 1;\n'],
  ['the path of an address on the web', "export const path = new URL('/a?b', 'https://example.org').pathname;\n"],
  ['a switch over every case', `${SHAPE}export const size = (shape: Shape): number => {\n  switch (shape.kind) {\n    case 'dot': return 0;\n    case 'box': return shape.side;\n  }\n};\n`],
  ['a switch that says what happens to the rest', `${SHAPE}export const size = (shape: Shape): number => {\n  switch (shape.kind) {\n    case 'box': return shape.side;\n    default: return 0;\n  }\n};\n`],
  ['a function of 30 lines', functionOf(30)],
  ['a function of 30 lines with a comment and an empty line in it', functionOf(30).replace('\n', '\n  // Why it counts.\n\n')],
] as const;

const rulesAgainst = async (text: string, file: string): Promise<(string | null)[]> => {
  const [result] = await eslint.lintText(text, { filePath: `${REPO}${file}` });
  if (result === undefined) throw new Error(`ESLint does not look at ${file}`);
  return result.messages.map(({ ruleId }) => ruleId);
};

describe('npm run lint', () => {
  it.each(REFUSED)('refuses %s', async (_what, rule, text) => {
    expect(await rulesAgainst(text, SOURCE)).toEqual([rule]);
  });

  it.each(ACCEPTED)('accepts %s', async (_what, text) => {
    expect(await rulesAgainst(text, SOURCE)).toEqual([]);
  });

  it.each(['scripts/step.ts', 'tests/global-setup.ts', 'apps/studio/src/main.tsx', 'packages/three/viewer-src/main.ts'])(
    'holds in %s too', async (file) => {
      const text = 'export default (dashed: boolean): string => String(dashed); // TODO\n';
      expect((await rulesAgainst(text, file)).sort()).toEqual(['no-restricted-syntax', 'no-restricted-syntax', 'no-warning-comments']);
    });

  it.each(['scripts/step.ts', 'tests/global-setup.ts', 'apps/studio/src/main.tsx', 'apps/studio/tests/built-studio.ts'])(
    'refuses a function of 31 lines in %s too', async (file) => {
      expect(await rulesAgainst(functionOf(31), file)).toEqual([LENGTH]);
    });

  it('lets a function in a test be longer', async () => {
    expect(await rulesAgainst(functionOf(31), 'tests/scripts/lint-rules.test.ts')).toEqual([]);
  });

  it('lets a config file export its default, because its tool asks for that, and nothing more', async () => {
    const config = 'packages/library/vitest.config.ts';
    expect(await rulesAgainst('export default {};\n', config)).toEqual([]);
    expect(await rulesAgainst('export const draw = (dashed: boolean): string => String(dashed);\n', config)).toEqual([SYNTAX]);
  });
});
