import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { checkSource, checkStyles, checkTokens, readTokens, type Breach, type Rule } from './design-rules.js';

const SOURCE = fileURLToPath(new URL('../src/', import.meta.url));
const TOKENS = readFileSync(new URL('../../../docs/design/tokens.css', import.meta.url), 'utf8');
const tokens = readTokens(TOKENS);

const filesEndingIn = (ending: RegExp): string[] =>
  readdirSync(SOURCE, { recursive: true, encoding: 'utf8' }).filter((name) => ending.test(name));

const breachesIn = (ending: RegExp, check: (text: string) => Breach[]): string[] =>
  filesEndingIn(ending).flatMap((name) =>
    check(readFileSync(join(SOURCE, name), 'utf8')).map(({ rule, line, found }) => `${name}:${line} ${rule}: ${found}`),
  );

const rulesOf = (breaches: readonly Breach[]): Rule[] => breaches.map(({ rule }) => rule);

describe('the Studio follows the design', () => {
  it('in every style sheet', () => {
    expect(filesEndingIn(/\.css$/).length).toBeGreaterThan(0);
    expect(breachesIn(/\.css$/, (css) => checkStyles(css, tokens))).toEqual([]);
  });

  it('in every other source file, which holds no look at all', () => {
    expect(breachesIn(/(?<!\.test)\.(tsx?|html)$/, checkSource)).toEqual([]);
  });

  it('in the tokens: no text style is smaller than 16px, on paper 12pt, and none of the serif than 20px', () => {
    expect(checkTokens(TOKENS)).toEqual([]);
  });
});

/** One planted breach per line. Without the rule that finds it, its line fails. */
const PLANTED: readonly (readonly [css: string, rule: Rule])[] = [
  ['p { font-size: 14px }', 'text under 16px'],
  ['p { font-size: smaller }', 'text under 16px'],
  ['p { font: var(--regular) 1rem/1 var(--family) }', 'text under 16px'],
  ['p { font: var(--regular) calc(var(--base) * 0.9)/1 var(--family) }', 'text under 16px'],
  ['p { font: caption }', 'text under 16px'],
  ['a:hover { color: var(--ink) }', 'hover'],
  ['.row:not(:hover) a { color: var(--ink) }', 'hover'],
  ['@media (hover: hover) { a { color: var(--ink) } }', 'hover'],
  ['main { background: var(--ink) }', 'dark background'],
  ['main { background-color: var(--soft) }', 'dark background'],
  ['main { background: var(--red) }', 'dark background'],
  ['.button-primary, main { background: var(--red) }', 'dark background'],
  ['dialog::backdrop { background: var(--red-down) }', 'dark background'],
  ['a[aria-current] { color: var(--red) }', 'red outside its places'],
  ['.field-error { border: var(--stroke) solid var(--red) }', 'red outside its places'],
  ['.button-secondary .icon { color: var(--red) }', 'red outside its places'],
  ['.card { box-shadow: var(--lift-main) }', 'red outside its places'],
  ['p { color: #333333 }', 'colour without a token'],
  ['p { color: tomato }', 'colour without a token'],
  ['p { border: var(--hair) solid black }', 'colour without a token'],
  ['p { fill: rgb(0 0 0 / 50%) }', 'colour without a token'],
  ['p { padding: 10px }', 'size without a token'],
  ['p { margin: var(--s4) -0.5rem }', 'size without a token'],
  ['p { width: 50% }', 'size without a token'],
  ['p { width: calc(100% - 12px) }', 'size without a token'],
  ['@media (min-width: 700px) { p { color: var(--ink) } }', 'size without a token'],
  ['p { transition: color 200ms var(--ease) }', 'duration without a token'],
  ['p { transition: color .2s }', 'duration without a token'],
  ['p { color: graytext }', 'colour without a token'],
  ['@media (forced-colors: active) { p { color: red } }', 'colour without a token'],
  ['p { color: var(--tomato) }', 'unknown token'],
  ['p { --mine: var(--ink) }', 'unknown token'],
  ['@media (prefers-reduced-motion: reduce) { p { transition: none } }', 'motion or theme preference'],
  ['@media (prefers-color-scheme: dark) { p { color: var(--ink) } }', 'motion or theme preference'],
  ['html { color-scheme: dark }', 'motion or theme preference'],
];

describe('a planted breach is found', () => {
  it.each(PLANTED)('%s', (css, rule) => {
    expect(rulesOf(checkStyles(css, tokens))).toContain(rule);
  });

  it.each([
    ['--label: var(--regular) 15px/1.4 var(--family);'],
    ['--label: var(--regular) calc(var(--base) * 0.95)/1.4 var(--family);'],
    ['--print-body: var(--regular) 11pt/14pt var(--family);'],
    ['--label: var(--regular) small/1.4 var(--family);'],
  ])('in the tokens: %s', (line) => {
    const planted = TOKENS.replace(/--base: .*/, (base) => `${base}\n${line}`).replace(/^ {2}--(label|print-body): .*$/gm, '');
    expect(rulesOf(checkTokens(planted))).toEqual(['text under 16px']);
  });

  it.each([
    ['another time', '--over-time: 0ms', '--over-time: 80ms'],
    ['a colour besides', '--press-scale: 1;', '--press-scale: 1; --ink: #000000;'],
    ['a theme', '/* The one question', '@media (prefers-color-scheme: dark) { :root { --ink: #ffffff } }\n/* The one question'],
    ['no question', '(prefers-reduced-motion: reduce)', '(min-width: 1px)'],
  ])('in the tokens, which ask the system for less motion and for nothing else: %s', (_what, before, planted) => {
    expect(rulesOf(checkTokens(TOKENS.replace(before, planted)))).toEqual(['motion or theme preference']);
  });

  it('in the tokens: a serif that is as small as the sans may be', () => {
    const planted = TOKENS.replace(/--name: .*/, '--name: var(--regular) calc(var(--base) * 1.2)/1.2 var(--book);');
    expect(rulesOf(checkTokens(planted))).toEqual(['serif under 20px']);
  });

  it('when the smallest size itself shrinks, in every text style that is built on it', () => {
    const smaller = TOKENS.replace('max(16px, 1rem)', 'max(14px, 1rem)');
    expect(rulesOf(checkTokens(smaller)).length).toBeGreaterThan(0);
    expect(rulesOf(checkStyles('p { font: var(--label) }', readTokens(smaller)))).toEqual(['text under 16px']);
  });

  it.each([
    '<p style={{ fontSize: 14 }}>', '<p style="color: red">', 'row.style.top = "3px"', '<style>', '<path fill="#000" />', '<text font-size="12">',
  ])('outside the style sheets: %s', (line) => {
    expect(rulesOf(checkSource(line))).toEqual(['style outside the style sheets']);
  });

  it('beside the one number that only the running page can measure, which itself passes', () => {
    const measured = "style={{ '--covered': `${covers}px` }}";
    expect(checkSource(measured)).toEqual([]);
    for (const line of [`${measured} style={{ top: 3 }}`, "style={{ '--covered': `${covers}px`, color: 'red' }}", "style={{ '--card': '#000' }}"]) {
      expect(rulesOf(checkSource(line))).toEqual(['style outside the style sheets']);
    }
  });

  it('in a question a script asks the browser', () => {
    expect(rulesOf(checkSource("matchMedia('(prefers-reduced-motion: reduce)')"))).toEqual(['motion or theme preference']);
  });
});

describe('what the design wants passes', () => {
  it.each([
    'p { font: var(--body); color: var(--ink); max-width: var(--reading) }',
    '.shell { min-height: 100dvh; grid-template-columns: 1fr auto; width: 100% }',
    '.button-primary:active { background: var(--red-down); color: var(--card) }',
    'a { padding: calc((var(--dock) - var(--hit)) / 2) 0; transition: background-color var(--press-time) var(--ease) }',
    '@media (min-width: var(--bp-laptop)) { nav { border-top: var(--stroke) solid transparent } }',
    '.brand-mark { fill: var(--red) }',
    '@media (forced-colors: active) { button { color: graytext } }',
  ])('%s', (css) => {
    expect(checkStyles(css, tokens)).toEqual([]);
  });
});
