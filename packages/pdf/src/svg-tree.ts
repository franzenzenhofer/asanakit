/** Reads an SVG of the engine. Whatever this package cannot draw stops here, so nothing is missing in a PDF without a word. */
import { parseXml, XmlElement, XmlText } from '@rgrove/parse-xml';

const PAINT = ['fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'stroke-dasharray', 'opacity'] as const;

/** Every element that can be drawn, with the attributes that are drawn. */
const DRAWN = {
  svg: ['xmlns', 'viewBox', 'width', 'height'],
  g: ['transform'],
  rect: ['x', 'y', 'width', 'height', ...PAINT],
  circle: ['cx', 'cy', 'r', ...PAINT],
  line: ['x1', 'y1', 'x2', 'y2', ...PAINT],
  path: ['d', ...PAINT],
  text: ['x', 'y', 'fill', 'font-family', 'font-size', 'font-weight', 'font-style', 'text-anchor', 'dominant-baseline'],
} as const satisfies Record<string, readonly string[]>;

export type ElementName = keyof typeof DRAWN;

/** They say something about the picture and change nothing in it. */
const SAYS_ONLY = /^(data-.+|role|aria-label)$/;

export interface SvgElement {
  readonly name: ElementName;
  readonly attributes: Readonly<Record<string, string>>;
  readonly children: readonly SvgElement[];
  /** Of a `text`: white space as a browser shows it, and every letter with its accents as one character where there is one. */
  readonly text: string;
}

const isDrawn = (name: string): name is ElementName => Object.hasOwn(DRAWN, name);

const checkAttributes = (name: ElementName, attributes: Readonly<Record<string, string>>): void => {
  const known: readonly string[] = DRAWN[name];
  for (const [attribute, value] of Object.entries(attributes)) {
    if (known.includes(attribute) || SAYS_ONLY.test(attribute)) continue;
    throw new Error(`The PDF cannot show ${attribute}="${value}" of <${name}>. It can show: ${known.join(', ')}`);
  }
};

/** A no-break space is not white space here. */
const asShown = (text: string): string => text.replace(/[ \t\r\n]+/g, ' ').replace(/^ | $/g, '').normalize('NFC');

const textIn = (element: XmlElement, name: ElementName): string => {
  const text = asShown(element.children.filter((child) => child instanceof XmlText).map((child) => child.text).join(''));
  if (text === '' || name === 'text') return text;
  throw new Error(`The PDF cannot show the text "${text}" in <${name}>, only in <text>`);
};

const readElement = (element: XmlElement): SvgElement => {
  const { name, attributes } = element;
  if (!isDrawn(name)) throw new Error(`The PDF cannot show the element <${name}>. It can show: ${Object.keys(DRAWN).join(', ')}`);
  checkAttributes(name, attributes);
  const children = element.children.filter((child) => child instanceof XmlElement).map(readElement);
  if (children.length > 0 && name !== 'svg' && name !== 'g') throw new Error(`The PDF cannot show an element inside <${name}>`);
  return { name, attributes, children, text: textIn(element, name) };
};

export const readSvg = (svg: string): SvgElement => {
  const { root } = parseXml(svg);
  if (root?.name !== 'svg') throw new Error(`A page of a PDF is made of an <svg>, not of <${root?.name ?? ''}>`);
  return readElement(root);
};

/** The number an attribute holds. One that SVG has no useful value for when it is missing has no `initial` here. */
export const numberOf = ({ name, attributes }: SvgElement, attribute: string, initial?: number): number => {
  const written = attributes[attribute];
  if (written === undefined) {
    if (initial !== undefined) return initial;
    throw new Error(`The PDF needs ${attribute} of <${name}>`);
  }
  const value = Number(written);
  if (written.trim() !== '' && Number.isFinite(value)) return value;
  throw new Error(`The PDF cannot show ${attribute}="${written}" of <${name}>: it is not a number`);
};

/** The one of these words that an attribute holds. The first is what SVG takes when it is not there. */
export const wordOf = <Word extends string>(
  { name, attributes }: SvgElement, attribute: string, words: readonly [Word, ...Word[]],
): Word => {
  const written = attributes[attribute] ?? words[0];
  const word = words.find((known) => known === written);
  if (word !== undefined) return word;
  throw new Error(`The PDF cannot show ${attribute}="${written}" of <${name}>. It can show: ${words.join(', ')}`);
};
