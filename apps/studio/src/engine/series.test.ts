import { expect, it } from 'vitest';
import { bundledLibrary } from './library.js';
import { figurePicture } from './render.js';
import { allSeries } from './series.js';

it('every series is listed with its name, its steps and three different whole figures', () => {
  const series = allSeries();
  expect(series.map(({ id }) => id).toSorted()).toEqual([...bundledLibrary().sheets.keys()].toSorted());
  for (const { id, name, steps, cover, sample } of series) {
    expect(name).toBe(bundledLibrary().sheets.get(id)?.name);
    expect(steps).toBeGreaterThan(4);
    expect(cover).toBeDefined();
    expect(new Set(sample.map(({ pose }) => pose.id)).size).toBe(3);
    for (const view of sample) expect(figurePicture(view, { width: 96, height: 96 }).svg).toContain('<svg');
  }
});

it('the easiest comes first, by the asanas in it', () => {
  const ids = allSeries().map(({ id }) => id);
  const placeOf = (id: string): number => ids.indexOf(id);
  expect(placeOf('hatha-beginner')).toBeLessThan(placeOf('surya-namaskara-a'));
  expect(placeOf('surya-namaskara-a')).toBeLessThan(placeOf('ashtanga-primary'));
});

it('the cover is the first figure', () => {
  expect(allSeries().find(({ id }) => id === 'hatha-beginner')?.cover?.pose.id).toBe('sukhasana');
});

it('they are the same objects every time', () => {
  expect(allSeries()).toBe(allSeries());
});
