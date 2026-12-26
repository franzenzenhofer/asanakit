import type { ReadStep } from '../../engine/sheet-reading.js';
import { formatRoute } from '../../router.js';

/** Where a figure leads. When the Library draws the asana in another way than the sheet, the page says so. */
export const stepAddress = ({ id, isOther }: NonNullable<ReadStep['opens']>): string =>
  formatRoute({ page: isOther ? 'asana-other' : 'asana', id });
