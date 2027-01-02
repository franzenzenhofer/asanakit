import { expect, it } from 'vitest';
import { bundledLibrary } from './library.js';
import { figurePicture, looksAlongFloor } from './render.js';
import { allSeries, BEGIN_WITH } from './series.js';

it('every series is listed with its name, its steps and different whole figures', () => {
  const series = allSeries();
  expect(series.map(({ id }) => id).toSorted()).toEqual([...bundledLibrary().sheets.keys()].toSorted());
  for (const { id, name, steps, cover, sample } of series) {
    expect(name).toBe(bundledLibrary().sheets.get(id)?.name);
    expect(steps).toBeGreaterThan(4);
    expect(cover).toBeDefined();
    expect(sample.length).toBeGreaterThan(1);
    expect(new Set(sample.map(({ pose }) => pose.id)).size).toBe(sample.length);
    for (const view of sample) expect(looksAlongFloor(view), `${id}: ${view.pose.id}`).toBe(true);
    for (const view of sample) expect(figurePicture(view, { width: 96, height: 96 }).svg).toContain('<svg');
  }
});

it('what a first visit begins with comes first, then the easiest, by the asanas in it', () => {
  const ids = allSeries().map(({ id }) => id);
  expect(BEGIN_WITH[0]).toBe('hatha-beginner');
  expect(ids.slice(0, BEGIN_WITH.length)).toEqual(BEGIN_WITH);
  const placeOf = (id: string): number => ids.indexOf(id);
  expect(placeOf('evening-rest')).toBeLessThan(placeOf('surya-namaskara-a'));
  expect(placeOf('surya-namaskara-a')).toBeLessThan(placeOf('ashtanga-primary'));
});

it('the cover is the first figure', () => {
  expect(allSeries().find(({ id }) => id === 'hatha-beginner')?.cover?.pose.id).toBe('sukhasana');
});

it('they are the same objects every time', () => {
  expect(allSeries()).toBe(allSeries());
});
