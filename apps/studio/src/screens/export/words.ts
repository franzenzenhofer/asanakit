import type { ExportFault } from '../../share/export.js';
import { cannotFitWords, countWords } from '../words.js';

export const exportFaultWords = (fault: ExportFault): string => {
  if (fault.code === 'no-style') return 'No picture was made, because Studio could not use your settings, and they say how a figure is drawn.';
  if (fault.code === 'too-large') return 'This picture is too large for this device, so no file was made.';
  if (fault.code === 'too-many-pages') return `No file was made. ${cannotFitWords(fault)}`;
  if (fault.code === 'not-loaded') return 'The part of the Studio that makes a PDF could not be loaded, so no file was made. Check your connection.';
  if (fault.code === 'failed') return `No file was made. The reason: ${fault.reason}`;
  return `This sheet means a drawing of ${countWords(fault.count, 'asana')} that is not on this device, so no file was made.`;
};
