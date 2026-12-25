import {
  FormatError, isVariation, parseDocument, usedPoseIds, type AnyDocument, type ContentHash, type Problem,
} from '@franzenzenhofer/asanakit-engine';

export type { ContentHash };

/** What a teacher can keep: an asana, whole or as a variation of another one, or a sheet. */
export type KeptDocument = Extract<AnyDocument, { readonly kind: 'pose' | 'sheet' }>;

export type DocumentKind = KeptDocument['kind'];

/** Why a text is nothing a teacher can keep, as data for the screen that says it. */
export type DocumentFault =
  | { readonly code: 'format'; readonly problems: readonly Problem[] }
  | { readonly code: 'kind-not-kept'; readonly received: string }
  /** Steps of the sheet name these asanas, and the sheet does not carry them. Nobody could say what it shows. */
  | { readonly code: 'poses-missing'; readonly name: string; readonly poses: readonly string[] };

export type DocumentReading = { readonly document: KeptDocument } | { readonly fault: DocumentFault };

const judge = (document: AnyDocument): DocumentReading => {
  if (document.kind === 'sequence') return { fault: { code: 'kind-not-kept', received: document.kind } };
  if (document.kind === 'pose') return { document };
  const carried = new Set(document.poses.map(({ id }) => id));
  const poses = usedPoseIds(document).filter((id) => !carried.has(id));
  return poses.length === 0 ? { document } : { fault: { code: 'poses-missing', name: document.name, poses } };
};

export const readDocument = (text: string): DocumentReading => {
  try {
    return judge(parseDocument(text, 'document'));
  } catch (error) {
    if (error instanceof FormatError) return { fault: { code: 'format', problems: error.problems } };
    throw error;
  }
};

/** Whether the document says only what differs from another asana. */
export const needsBase = (document: KeptDocument): boolean => isVariation(document);
