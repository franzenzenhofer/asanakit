import { expect, it } from 'vitest';
import { exportFaultWords } from './words.js';

it('a file that was not made has a reason', () => {
  expect(exportFaultWords({ code: 'no-style' })).toBe('No picture was made, because Studio could not use your settings, and they say how a figure is drawn.');
  expect(exportFaultWords({ code: 'too-large' })).toBe('This picture is too large for this device, so no file was made.');
  expect(exportFaultWords({ code: 'drawing-missing', count: 1 })).toBe('This sheet means a drawing of 1 asana that is not on this device, so no file was made.');
  expect(exportFaultWords({ code: 'drawing-missing', count: 2 })).toBe('This sheet means a drawing of 2 asanas that is not on this device, so no file was made.');
  expect(exportFaultWords({ code: 'too-many-pages', wanted: 1, needed: 4 }))
    .toBe('No file was made. This sheet should have 1 page at most, and it needs 4. Choose Free, or take something off the pages below.');
  expect(exportFaultWords({ code: 'not-loaded' }))
    .toBe('The part of the Studio that makes a PDF could not be loaded, so no file was made. Check your connection.');
  expect(exportFaultWords({ code: 'failed', reason: 'Failed to fetch' })).toBe('No file was made. The reason: Failed to fetch');
});
