/** General: the sheet that an asana goes into when nobody says another one. The first Save into it makes it. */
import type { Settings } from '../engine/settings.js';
import { emptySheet, type Work } from '../engine/work.js';

/** Fixed, so that it stays General with any name. Every other id of an own sheet ends in random letters. */
const GENERAL = { id: 'general', name: 'General' } as const;

export const isGeneral = ({ kind, id }: { readonly kind: string; readonly id: string }): boolean => kind === 'sheet' && id === GENERAL.id;

export const generalSheet = ({ startSide, ...print }: Settings): Work<'sheet'> => emptySheet({ ...GENERAL, startSide, print });
