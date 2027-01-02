import { useEffect } from 'preact/hooks';
import { librarySheet } from '../../engine/library.js';
import type { Route } from '../../router.js';
import { answerFrom } from '../../store/follow.js';
import { noteOpened } from '../../store/recent.js';

/** Notes that an own sheet was opened, to read it or to change it, so that lists of sheets can begin with it. Where nothing can be stored, they have another order. */
export const useNoteOpened = (route: Route): void => {
  const sheet = (route.page === 'sheet' || route.page === 'sheet-builder') && librarySheet(route.id) === undefined ? route.id : undefined;
  useEffect(() => {
    if (sheet !== undefined) void answerFrom(() => noteOpened(sheet));
  }, [sheet]);
};
