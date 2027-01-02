import { expect, it } from 'vitest';
import { keyboardOf, NO_KEYBOARD } from './use-keyboard.js';

const view = (height: number, offsetTop = 0, scale = 1): { readonly height: number; readonly offsetTop: number; readonly scale: number } => ({ height, offsetTop, scale });

it('a browser that does not say what it shows has no keyboard for the Studio', () => {
  expect(keyboardOf({ view: null, windowHeight: 844, tallest: 844 })).toEqual(NO_KEYBOARD);
});

it.each([
  ['nothing is open', view(844), 844, { isOpen: false, covers: 0 }],
  ['the bar of the browser came back', view(764), 844, { isOpen: false, covers: 80 }],
  ['it lies over the page, as on an iPhone', view(508), 844, { isOpen: true, covers: 336 }],
  ['it lies over the page, which was moved up', view(508, 200), 844, { isOpen: true, covers: 136 }],
  ['the window got smaller, as on Android', view(508), 508, { isOpen: true, covers: 0 }],
  ['somebody has enlarged the page', view(422, 0, 2), 844, NO_KEYBOARD],
])('%s', (_, seen, windowHeight, keyboard) => {
  expect(keyboardOf({ view: seen, windowHeight, tallest: 844 })).toEqual(keyboard);
});
