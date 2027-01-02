import { expect, it } from 'vitest';
import { formatRoute } from '../router.js';
import { draftPageOf } from './object-route.js';

it('a draft goes on where it was begun: on the page of the asana, or at the step of a sheet', () => {
  expect(formatRoute(draftPageOf({ id: 'vrksasana' }))).toBe('#/asana/vrksasana/edit');
  expect(formatRoute(draftPageOf({ id: 'vrksasana', at: { sheet: 'tuesday', place: { section: 0, step: 2 } } }))).toBe('#/sheet/tuesday/edit/asana/1-3');
});
