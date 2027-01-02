import { expect, it } from 'vitest';
import { stepAddress } from './step-address.js';

it('leads to the asana, and to the page that says so when the Library draws it in another way', () => {
  expect(stepAddress({ id: 'vrksasana', isOther: false })).toBe('#/asana/vrksasana');
  expect(stepAddress({ id: 'vrksasana', isOther: true })).toBe('#/asana/vrksasana/other-drawing');
});
