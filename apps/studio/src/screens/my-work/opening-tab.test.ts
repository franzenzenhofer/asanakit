import { expect, it } from 'vitest';
import { openingTab } from './opening-tab.js';

it.each([['sheet', 'sheets'], ['pose', 'asanas'], ['collection', 'collections']] as const)('My work opens where a %s is that was changed last', (kind, tab) => {
  expect(openingTab([{ kind }, { kind: 'sheet' }, { kind: 'pose' }])).toBe(tab);
});

it('My work opens on the sheets when there is nothing', () => {
  expect(openingTab([])).toBe('sheets');
});
