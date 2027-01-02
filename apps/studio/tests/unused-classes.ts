import { parse } from 'postcss';
import { forEachChild, createSourceFile, isJsxAttribute, isNoSubstitutionTemplateLiteral, isStringLiteral, isTemplateExpression, ScriptTarget, type Node } from 'typescript';

/** The classes a block puts together from a beginning and one of its variants. */
const VARIANTS: Readonly<Record<string, readonly string[]>> = {
  'button-': ['primary', 'secondary', 'quiet', 'destructive', 'link'],
  'card-': ['above', 'beside'],
  'figure-': ['sample', 'step', 'thumb', 'tile'],
  'message-': ['decision', 'done', 'error', 'warning'],
  'sample-': ['action', 'body', 'cue', 'label', 'name', 'sanskrit', 'section', 'soft', 'title'],
  'section-': ['large', 'plain'],
  'side-by-side-': ['sample', 'tile'],
};

const wordsOf = (text: string): string[] => text.split(/\s+/).filter((word) => word !== '');

/** A piece that ends in the middle of a class stands for all its variants. */
const classesOf = (text: string): string[] => wordsOf(text).flatMap((word) => VARIANTS[word]?.map((variant) => word + variant) ?? [word]);

const textsBelow = (node: Node): string[] => {
  if (isStringLiteral(node) || isNoSubstitutionTemplateLiteral(node)) return [node.text];
  const own = isTemplateExpression(node) ? [node.head.text, ...node.templateSpans.map(({ literal }) => literal.text)] : [];
  const below: string[] = [];
  forEachChild(node, (child) => void below.push(...textsBelow(child)));
  return [...own, ...below];
};

const classAttributes = (node: Node): Node[] => {
  if (isJsxAttribute(node) && node.name.getText() === 'class') return [node];
  const found: Node[] = [];
  forEachChild(node, (child) => void found.push(...classAttributes(child)));
  return found;
};

const classesInStyle = (css: string): string[] => {
  const found: string[] = [];
  parse(css).walkRules(({ selector }) => void found.push(...[...selector.matchAll(/\.(-?[a-z][\w-]*)/gi)].map(([, name = '']) => name)));
  return found;
};

interface Sources {
  readonly styles: readonly string[];
  /** TypeScript, with or without JSX. */
  readonly scripts: readonly string[];
}

export interface Unused {
  /** Classes that have a look and that nobody names. */
  readonly nobodyNames: readonly string[];
  /** Classes that an element has and no style sheet knows. */
  readonly noLook: readonly string[];
}

export const unusedClasses = ({ styles, scripts }: Sources): Unused => {
  const files = scripts.map((text) => createSourceFile('a.tsx', text, ScriptTarget.Latest, true));
  const named = new Set(files.flatMap(textsBelow).flatMap(classesOf));
  const given = new Set(files.flatMap(classAttributes).flatMap(textsBelow).flatMap(classesOf));
  const styled = new Set(styles.flatMap(classesInStyle));
  const variants = new Set(Object.entries(VARIANTS).flatMap(([start, ends]) => ends.map((end) => start + end)));
  return {
    nobodyNames: [...styled].filter((name) => !named.has(name)).sort(),
    // A variant may look like the block itself.
    noLook: [...given].filter((name) => !styled.has(name) && !variants.has(name)).sort(),
  };
};
