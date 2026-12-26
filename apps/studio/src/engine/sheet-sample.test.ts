import { expect, it } from 'vitest';
import { bundledLibrary } from './library.js';
import { figurePicture } from './render.js';
import { listedSheets } from './sheet-sample.js';

it('every bundled sheet is listed with its name, its steps and up to four whole figures', () => {
  const sheets = listedSheets();
  expect(sheets.map(({ id }) => id)).toEqual([...bundledLibrary().sheets.keys()]);
  for (const { id, name, steps, sample } of sheets) {
    expect(name).toBe(bundledLibrary().sheets.get(id)?.name);
    expect(steps).toBeGreaterThan(4);
    expect(sample).toHaveLength(4);
    for (const view of sample) expect(figurePicture(view, { width: 64, height: 64 }).svg).toContain('<svg');
  }
  expect(sheets.find(({ id }) => id === 'hatha-beginner')?.sample[0]?.pose.id).toBe('sukhasana');
});

it('they are the same objects every time', () => {
  expect(listedSheets()).toBe(listedSheets());
});
