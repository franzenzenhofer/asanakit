import { evenly } from './evenly.js';
import { looksAlongFloor, type FigureView } from './render.js';

/** How many figures stand for a whole sheet, on its card. */
const MOST_FIGURES = 4;

/** From all over a sheet, the ones that read best small: a body on a mat seen from above is there only when the sheet has nothing else. */
export const cardFigures = <View extends FigureView>(views: readonly View[]): readonly View[] => {
  const clear = views.filter(looksAlongFloor);
  return evenly(clear.length > 0 ? clear : views, MOST_FIGURES);
};
