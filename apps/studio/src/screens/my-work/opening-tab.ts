import type { DocumentKind } from '../../engine/documents.js';
import type { WorkTab } from '../../router.js';

const TABS = { sheet: 'sheets', pose: 'asanas', collection: 'collections' } as const satisfies Record<DocumentKind, WorkTab>;

/** Where My work opens as long as nobody has chosen a tab: on what was changed last, so that nobody looks for it. The last change stands first. */
export const openingTab = ([last]: readonly { readonly kind: DocumentKind }[]): WorkTab => (last === undefined ? 'sheets' : TABS[last.kind]);
