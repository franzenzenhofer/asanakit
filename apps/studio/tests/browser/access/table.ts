/**
 * Every page of the router with its screens, for the tests of `src/screens/access`. A new screen, or a new state that only a tap
 * shows, is one line in the list of its page.
 */
import type { Route } from '../../../src/router.js';
import { ARRIVALS } from './arrivals.js';
import { ASANAS, SHEETS } from './objects.js';
import { PLACES } from './places.js';
import type { States } from './state.js';
import { WORK } from './work.js';

export { ARRIVALS, ASANAS, PLACES, SHEETS, WORK };

/** Does not compile as long as a page of the router is missing. */
export const TABLE: Readonly<Record<Route['page'], States>> = { ...PLACES, ...ASANAS, ...SHEETS, ...WORK, ...ARRIVALS };
