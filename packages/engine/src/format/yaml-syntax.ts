import { isScalar, visit, type Document, type ErrorCode } from 'yaml';
import type { SyntaxReason } from './problem.js';

/** The errors of the YAML library by what an author does about them. */
const REASONS: Readonly<Record<ErrorCode, SyntaxReason>> = {
  TAB_AS_INDENT: 'tab',
  BAD_INDENT: 'indent',
  BLOCK_AS_IMPLICIT_KEY: 'nested-key',
  MULTILINE_IMPLICIT_KEY: 'no-colon',
  MISSING_CHAR: 'not-closed',
  BLOCK_IN_FLOW: 'no-comma',
  BAD_SCALAR_START: 'first-letter',
  UNEXPECTED_TOKEN: 'leftover',
  BAD_DQ_ESCAPE: 'escape',
  ALIAS_PROPS: 'other',
  BAD_ALIAS: 'other',
  BAD_COLLECTION_TYPE: 'other',
  BAD_DIRECTIVE: 'other',
  BAD_PROP_ORDER: 'other',
  DUPLICATE_KEY: 'other',
  IMPOSSIBLE: 'other',
  KEY_OVER_1024_CHARS: 'other',
  MULTIPLE_ANCHORS: 'other',
  MULTIPLE_DOCS: 'other',
  MULTIPLE_TAGS: 'other',
  NON_STRING_KEY: 'other',
  RESOURCE_EXHAUSTION: 'other',
  TAG_RESOLVE_FAILED: 'other',
};

export interface SyntaxFault {
  readonly reason: SyntaxReason;
  readonly offset: number;
}

/** Where the quoted text starts that goes on to this place. An open quote takes the whole rest of the file. */
const quoteBefore = (document: Document.Parsed, offset: number): number | undefined => {
  let start: number | undefined;
  visit(document, {
    Scalar: (_key, scalar) => {
      const [from, to] = scalar.range ?? [0, 0];
      if (isScalar(scalar) && scalar.type?.startsWith('QUOTE') === true && from < offset && to >= offset) start = from;
    },
  });
  return start;
};

/** Why the text is no YAML, from the first error: the others follow from it. */
export const syntaxFault = (document: Document.Parsed, { code, pos: [offset] }: Document.Parsed['errors'][number]): SyntaxFault => {
  const reason = REASONS[code];
  const quote = reason === 'not-closed' ? quoteBefore(document, offset) : undefined;
  return quote === undefined ? { reason, offset } : { reason: 'open-quote', offset: quote };
};
