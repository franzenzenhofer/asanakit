import { snap } from '../core/snap.js';

export type AttrValue = string | number | undefined;

export interface SvgNode {
  readonly name: string;
  readonly attrs: Readonly<Record<string, AttrValue>>;
  readonly children: readonly SvgNode[];
  readonly text?: string;
}

const DECIMALS = 3;
const STEPS = 10 ** DECIMALS;

/** Of the distance between two printed values. */
const ALMOST_HALF = 0.4999;

/** Finer than DECIMALS, coarser than the noise of a double: see `num`. */
const SNAP_STEPS = 1e6;

/**
 * Round coordinates so the same pose always serialises to the same bytes.
 * Figures are symmetric, so many coordinates sit exactly between two printed
 * values, where the last bit would decide. Snapping first removes that bit.
 */
export const num = (value: number): number => stepsOf(value) / STEPS + 0;

/** The printed value, counted in its last decimal. */
const stepsOf = (value: number): number => {
  const snapped = snap(value, SNAP_STEPS);
  const steps = snapped * STEPS;
  const nearest = Math.round(steps);
  // Of a picture's time a fifth went into `toFixed`. Only a value exactly between two printed ones needs it.
  return Math.abs(steps - nearest) < ALMOST_HALF ? nearest : Math.round(Number(snapped.toFixed(DECIMALS)) * STEPS);
};

/** What stands behind the whole number, for every step. */
const FRACTIONS: readonly string[] = Array.from({ length: STEPS }, (_, i) =>
  i === 0 ? '' : `.${String(i).padStart(DECIMALS, '0').replace(/0+$/, '')}`);

/** Up to here the steps of a number are counted without loss. */
const COUNTABLE = 1e9;

/** `num` as text. Two whole numbers are printed in half the time of one with decimals, and a path is made of numbers. */
export const numText = (value: number): string => {
  if (Math.abs(value) > COUNTABLE) return String(num(value));
  const steps = stepsOf(value);
  const size = Math.abs(steps);
  const whole = Math.floor(size / STEPS);
  return `${steps < 0 ? '-' : ''}${whole}${FRACTIONS[size - whole * STEPS] as string}`;
};

export const el = (name: string, attrs: Record<string, AttrValue> = {}, children: readonly SvgNode[] = []): SvgNode => ({
  name,
  attrs,
  children,
});

export const textEl = (name: string, attrs: Record<string, AttrValue>, text: string): SvgNode => ({
  name,
  attrs,
  children: [],
  text,
});

export const group = (attrs: Record<string, AttrValue>, children: readonly SvgNode[]): SvgNode =>
  el('g', attrs, children.filter(Boolean));

/** What has a meaning in a document. Hardly any value of a picture holds one, and to look once is cheaper than to replace four times. */
const MARKUP = /[&<>"]/;

const escapeText = (value: string): string =>
  (MARKUP.test(value) ? value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;') : value);

const escapeAttr = (value: string): string => (MARKUP.test(value) ? escapeText(value).replaceAll('"', '&quot;') : value);

const attrString = (attrs: Readonly<Record<string, AttrValue>>): string => {
  let text = '';
  for (const name of Object.keys(attrs)) {
    const value = attrs[name];
    if (value !== undefined) text += ` ${name}="${typeof value === 'number' ? numText(value) : escapeAttr(value)}"`;
  }
  return text;
};

const build = (node: SvgNode, depth: number, out: string[]): void => {
  const pad = '  '.repeat(depth);
  const open = `${pad}<${node.name}${attrString(node.attrs)}`;
  if (node.text !== undefined) {
    out.push(`${open}>${escapeText(node.text)}</${node.name}>`);
  } else if (node.children.length === 0) {
    out.push(`${open}/>`);
  } else {
    out.push(`${open}>`);
    for (const child of node.children) build(child, depth + 1, out);
    out.push(`${pad}</${node.name}>`);
  }
};

/**
 * Serialise to a standalone SVG document. Text and attributes are
 * entity-escaped, so the output is safe to inline into HTML - a pose name can
 * never break out of a <text> element. Pure string building: byte-deterministic
 * and browser-safe.
 */
export const serialize = (root: SvgNode): string => {
  const out: string[] = [];
  build(root, 0, out);
  return `${out.join('\n')}\n`;
};
