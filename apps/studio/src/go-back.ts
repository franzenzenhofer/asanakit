import { goTo, type KnownRoute } from './router.js';

/** What Back does. A page that was opened by its address alone has nothing behind it, and leads to `parent`. */
export const goBack = (parent: KnownRoute): void => {
  if (history.length > 1) history.back();
  else goTo(parent);
};
