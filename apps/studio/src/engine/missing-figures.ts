import type { SheetReading } from './sheet-reading.js';

/** Of how many steps nothing can be drawn. Its own file, because reading a sheet loads the Library, and the first page must not. */
export const missingFigures = ({ sections }: SheetReading): number =>
  sections.flatMap(({ steps }) => steps).filter(({ figure }) => 'missing' in figure).length;
