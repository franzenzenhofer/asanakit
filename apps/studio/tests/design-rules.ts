import { parse, type Declaration } from 'postcss';

/** What the design forbids, in the words a failing test prints. */
export type Rule =
  | 'text under 16px'
  | 'serif under 20px'
  | 'hover'
  | 'dark background'
  | 'red outside its places'
  | 'colour without a token'
  | 'size without a token'
  | 'duration without a token'
  | 'unknown token'
  | 'motion or theme preference'
  | 'style outside the style sheets';

export interface Breach {
  readonly rule: Rule;
  readonly line: number;
  readonly found: string;
}

export type Tokens = ReadonlyMap<string, string>;

const SMALLEST_TEXT = 16;
/** EB Garamond looks smaller than it is. */
const SMALLEST_SERIF = 20;
const PX_PER_PT = 96 / 72;

/** Paper, card and well lie above it, every ink far below. */
const LIGHT = 0.8;

/** The only things that are filled: the one main button with red, and with ink what is ticked, chosen or has just been done. The key of the muscles has the colours of the figure. */
const FILLED = /\.(button-primary|main-button|switch-button|chip|owner-dot|well|message-done|muscle-working|muscle-stretched)\b/;

/** Red has four places: the main button, "Yours", the glyph Saved, and the logo. */
const RED = /^\.(button-primary|main-button|owner-dot|brand-mark)\b|^\.save-button \.button-secondary \.icon$/;

const COLOUR_PROPERTY = /^(color|background(?!-clip)|border|outline|fill|stroke|text-decoration|box-shadow|text-shadow|caret-color|accent-color|-webkit-tap)/;

/** Every bare word such a property may hold. A named colour is none of them. */
const COLOURLESS = new Set(
  'none transparent currentcolor inherit inset solid underline collapse separate round top right bottom left center no-repeat calc linear-gradient repeating-linear-gradient'.split(' '),
);

const COLOUR = /#[\da-f]{3,8}\b|\b(?:rgb|hsl|hwb|lab|lch|oklab|oklch|color|color-mix)a?\(/i;

/** Shares of the room there is. They are no sizes of their own. */
const SHARE = /^(100%|100dvh|100vw|[\d.]+fr)$/;

const PREFERENCE = /prefers-(?:reduced-motion|color-scheme)/;

/** What only the running page can measure: how much of the lower edge a keyboard covers. The style sheet says what follows from it. */
const MEASURED = "style={{ '--covered': `${covers}px` }}";

/** An inline style, a style element, or an attribute that gives an SVG its look. */
const STYLE_IN_SOURCE = /\bstyle=|<style\b|\.style\b|\.cssText\b|\s(?:fill|stroke|color|opacity|font-?\w+|stroke-?\w+)=["{]/i;

export const readTokens = (css: string): Tokens => {
  const tokens = new Map<string, string>();
  parse(css).walkDecls(/^--/, ({ prop, value }) => void tokens.set(prop, value));
  return tokens;
};

/** The value with every token replaced by what it stands for. An unknown one stays, and has its own rule. */
const resolve = (value: string, tokens: Tokens): string =>
  value.replace(/var\((--[\w-]+)\)/g, (all, name: string) => {
    const meaning = tokens.get(name);
    return meaning === undefined ? all : resolve(meaning, tokens);
  });

/** The size of a resolved `font` value for a reader who left the browser as it is: 1rem is 16px. */
const textSize = (font: string): number => {
  const size = /(?:^|\s)(?:min\()?(?:calc\()?(?:max\(([\d.]+)px, 1rem\)|([\d.]+)(px|pt))(?: \* ([\d.]+)\))?(?:, [\d.]+px\))?\//.exec(font);
  if (size === null) return 0;
  const [, floor, plain, unit, factor = '1'] = size;
  return Number(floor ?? plain) * (unit === 'pt' ? PX_PER_PT : 1) * Number(factor);
};

const isTextTooSmall = (font: string, tokens: Tokens): boolean => textSize(resolve(font, tokens)) < SMALLEST_TEXT;

const isSerifTooSmall = (font: string, tokens: Tokens): boolean => font.endsWith('var(--book)') && textSize(resolve(font, tokens)) < SMALLEST_SERIF;

/** The system is asked once whether somebody wants less motion, and the answer is the times alone. */
const asksForMotion = (css: string): boolean => {
  const questions: string[] = [];
  parse(css).walkAtRules('media', ({ params, nodes = [] }) => {
    if (!PREFERENCE.test(params)) return;
    const set = nodes.flatMap((rule) => ('nodes' in rule ? (rule.nodes ?? []) : [])).map((node) => ('prop' in node ? `${String(node.prop)}: ${String(node.value)}` : ''));
    questions.push(`${params} ${set.join(', ')}`);
  });
  return questions.length === 1 && questions[0] === '(prefers-reduced-motion: reduce) --press-time: 0ms, --over-time: 0ms, --press-scale: 1';
};

/** Text sizes live in the tokens, so a token that is too small is a breach wherever it is used. */
export const checkTokens = (css: string): Breach[] => {
  const tokens = readTokens(css);
  const breaches: Breach[] = [];
  parse(css).walkDecls(/^--/, ({ prop, value, source }) => {
    if (!/[/ ]var\(--(family|book)\)$/.test(value)) return;
    const add = (rule: Rule): void => void breaches.push({ rule, line: source?.start?.line ?? 0, found: `${prop}: ${value}` });
    if (isTextTooSmall(value, tokens)) add('text under 16px');
    else if (isSerifTooSmall(value, tokens)) add('serif under 20px');
  });
  if (!asksForMotion(css)) breaches.push({ rule: 'motion or theme preference', line: 0, found: 'the one question for less motion' });
  return breaches;
};

const luminance = (hex: string): number => {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5]
    .map((start) => parseInt(hex.slice(start, start + 2), 16) / 255)
    .map((part) => (part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4));
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
};

/** The shadow of the main button is red as well, and has its place with it. */
const isRed = (value: string): boolean => /var\(--(red|red-down|lift-main)\)/.test(value);

const isDark = (value: string, tokens: Tokens): boolean =>
  (resolve(value, tokens).match(/#[\da-f]{6}\b/gi) ?? []).some((hex) => luminance(hex) < LIGHT);

const breaksTextRule = (prop: string, value: string, tokens: Tokens): boolean => {
  if (prop === 'font-size' || prop === 'zoom') return true;
  if (prop !== 'font' || value === 'inherit') return false;
  return !/^var\(--[\w-]+\)$/.test(value) || isTextTooSmall(value, tokens);
};

/** What is left of a value without its tokens, texts and shares: whatever stands here was typed by hand. */
const checkTyped = (prop: string, value: string): Rule[] => {
  const typed = value.replace(/var\(--[\w-]+\)/g, ' ').replace(/"[^"]*"|'[^']*'/g, ' ');
  const measures = [...typed.matchAll(/(?<![\w#.-])-?[\d.]+(%|[a-z]+)/gi)].filter(([all]) => !SHARE.test(all));
  const words = typed.match(/(?<![\w#-])[a-z][a-z-]*/gi) ?? [];
  const isNamed = COLOUR_PROPERTY.test(prop) && words.some((word) => !COLOURLESS.has(word.toLowerCase()));
  const isTime = (unit = ''): boolean => /^m?s$/i.test(unit);
  return [
    ...(COLOUR.test(typed) || isNamed ? ['colour without a token' as const] : []),
    ...(measures.some(([, unit]) => !isTime(unit)) ? ['size without a token' as const] : []),
    ...(measures.some(([, unit]) => isTime(unit)) ? ['duration without a token' as const] : []),
  ];
};

const selectorOf = ({ parent }: Declaration): string => (parent !== undefined && 'selector' in parent ? String(parent.selector) : '');

/** Where the browser sets all colours, a token has none, and what is not available has the grey of the browser. */
const isSystemGrey = ({ value, parent }: Declaration): boolean => {
  const around = parent?.parent;
  return value === 'graytext' && around?.type === 'atrule' && 'params' in around && around.params === '(forced-colors: active)';
};

const checkDeclaration = (declaration: Declaration, tokens: Tokens): Rule[] => {
  const { prop, value } = declaration;
  const names = [...value.matchAll(/--[\w-]+/g)].map(([name]) => name);
  const isOnly = (places: RegExp): boolean => selectorOf(declaration).split(',').every((selector) => places.test(selector.trim()));
  return [
    ...(isSystemGrey(declaration) ? [] : checkTyped(prop, value)),
    // A name of its own would be a second source of values, so the style sheets define none.
    ...(prop.startsWith('--') || names.some((name) => !tokens.has(name)) ? ['unknown token' as const] : []),
    ...(breaksTextRule(prop, value, tokens) ? ['text under 16px' as const] : []),
    ...(prop.startsWith('background') && !isOnly(FILLED) && isDark(value, tokens) ? ['dark background' as const] : []),
    ...(isRed(value) && !isOnly(RED) ? ['red outside its places' as const] : []),
    ...(prop === 'color-scheme' ? ['motion or theme preference' as const] : []),
  ];
};

export const checkStyles = (css: string, tokens: Tokens): Breach[] => {
  const breaches: Breach[] = [];
  const add = (rules: readonly Rule[], found: string, line = 0): void => void breaches.push(...rules.map((rule) => ({ rule, line, found })));
  parse(css).walk((node) => {
    const line = node.source?.start?.line;
    if (node.type === 'decl') add(checkDeclaration(node, tokens), `${node.prop}: ${node.value}`, line);
    if (node.type === 'rule' && /:hover\b/.test(node.selector)) add(['hover'], node.selector, line);
    if (node.type !== 'atrule') return;
    if (/hover/.test(node.params)) add(['hover'], node.params, line);
    if (PREFERENCE.test(node.params)) add(['motion or theme preference'], node.params, line);
    if (node.name === 'media') add(checkTyped('', node.params), node.params, line);
  });
  return breaches;
};

/** For .ts, .tsx and .html: the look belongs into the style sheets, where the rules above can read it. */
export const checkSource = (text: string): Breach[] =>
  text.split('\n').flatMap((found, index) => [
    ...(STYLE_IN_SOURCE.test(found.replace(MEASURED, '')) ? [{ rule: 'style outside the style sheets' as const, line: index + 1, found }] : []),
    ...(PREFERENCE.test(found) ? [{ rule: 'motion or theme preference' as const, line: index + 1, found }] : []),
  ]);
