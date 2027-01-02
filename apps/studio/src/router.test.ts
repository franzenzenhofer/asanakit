import { describe, expect, it } from 'vitest';
import { formatRoute, pageOf, parseRoute, placeOf, type KnownRoute } from './router.js';

/** One address per page. The type makes a page without a row here an error. */
const ADDRESSES: { [Page in KnownRoute['page']]: [address: string, route: Extract<KnownRoute, { page: Page }>] } = {
  asanas: ['#/asanas', { page: 'asanas' }],
  home: ['#/home', { page: 'home' }],
  'my-work': ['#/home/sheets', { page: 'my-work', tab: 'sheets' }],
  deleted: ['#/home/deleted', { page: 'deleted' }],
  settings: ['#/settings', { page: 'settings' }],
  import: ['#/import', { page: 'import' }],
  asana: ['#/asana/vrksasana', { page: 'asana', id: 'vrksasana' }],
  'asana-editor': ['#/asana/vrksasana-p3x9d/edit', { page: 'asana-editor', id: 'vrksasana-p3x9d' }],
  'asana-editor-save': ['#/asana/vrksasana-p3x9d/edit/save', { page: 'asana-editor-save', id: 'vrksasana-p3x9d' }],
  'asana-origin': ['#/asana/vrksasana-p3x9d/origin', { page: 'asana-origin', id: 'vrksasana-p3x9d' }],
  'asana-versions': ['#/asana/vrksasana-p3x9d/versions', { page: 'asana-versions', id: 'vrksasana-p3x9d' }],
  'asana-review': ['#/asana/vrksasana-p3x9d/review', { page: 'asana-review', id: 'vrksasana-p3x9d' }],
  'asana-other': ['#/asana/vrksasana/other-drawing', { page: 'asana-other', id: 'vrksasana' }],
  'asana-save': ['#/asana/vrksasana/save', { page: 'asana-save', id: 'vrksasana' }],
  'asana-share': ['#/asana/vrksasana/share', { page: 'asana-share', id: 'vrksasana' }],
  'asana-export': ['#/asana/vrksasana/export', { page: 'asana-export', id: 'vrksasana' }],
  sheet: ['#/sheet/hatha-beginner', { page: 'sheet', id: 'hatha-beginner' }],
  'sheet-step': ['#/sheet/hatha-beginner/asana/2-1', { page: 'sheet-step', id: 'hatha-beginner', section: 1, step: 0 }],
  'sheet-builder': ['#/sheet/tuesday-beginners-k7q2m/edit', { page: 'sheet-builder', id: 'tuesday-beginners-k7q2m' }],
  'sheet-add': ['#/sheet/tuesday-beginners-k7q2m/edit/add', { page: 'sheet-add', id: 'tuesday-beginners-k7q2m' }],
  'sheet-asana': ['#/sheet/tuesday-beginners-k7q2m/edit/asana/2-1', { page: 'sheet-asana', id: 'tuesday-beginners-k7q2m', section: 1, step: 0 }],
  'sheet-asana-save': ['#/sheet/tuesday-beginners-k7q2m/edit/asana/2-1/save', { page: 'sheet-asana-save', id: 'tuesday-beginners-k7q2m', section: 1, step: 0 }],
  'sheet-insert': ['#/sheet/tuesday-beginners-k7q2m/edit/insert', { page: 'sheet-insert', id: 'tuesday-beginners-k7q2m' }],
  'sheet-edit-share': ['#/sheet/tuesday-beginners-k7q2m/edit/share', { page: 'sheet-edit-share', id: 'tuesday-beginners-k7q2m' }],
  'sheet-origin': ['#/sheet/tuesday-beginners-k7q2m/origin', { page: 'sheet-origin', id: 'tuesday-beginners-k7q2m' }],
  'sheet-versions': ['#/sheet/tuesday-beginners-k7q2m/versions', { page: 'sheet-versions', id: 'tuesday-beginners-k7q2m' }],
  'sheet-review': ['#/sheet/tuesday-beginners-k7q2m/review', { page: 'sheet-review', id: 'tuesday-beginners-k7q2m' }],
  'sheet-share': ['#/sheet/hatha-beginner/share', { page: 'sheet-share', id: 'hatha-beginner' }],
  'sheet-print': ['#/sheet/hatha-beginner/print', { page: 'sheet-print', id: 'hatha-beginner' }],
  collection: ['#/collection/training-2027-w2c6r', { page: 'collection', id: 'training-2027-w2c6r' }],
  'collection-edit': ['#/collection/training-2027-w2c6r/edit', { page: 'collection-edit', id: 'training-2027-w2c6r' }],
  'collection-add': ['#/collection/training-2027-w2c6r/edit/add', { page: 'collection-add', id: 'training-2027-w2c6r' }],
  'collection-share': ['#/collection/training-2027-w2c6r/share', { page: 'collection-share', id: 'training-2027-w2c6r' }],
  receive: ['#/i/1.q1YqSy0qzszPAwA_-', { page: 'receive', data: '1.q1YqSy0qzszPAwA_-' }],
};

describe('the address of a page', () => {
  it.each(Object.values(ADDRESSES))('%s is read and written back the same', (address, route) => {
    expect(parseRoute(address)).toEqual(route);
    expect(formatRoute(route)).toBe(address);
  });

  it.each(['sheets', 'asanas', 'collections'] as const)('has a page for the %s of the teacher', (tab) => {
    expect(parseRoute(`#/home/${tab}`)).toEqual({ page: 'my-work', tab });
    expect(formatRoute({ page: 'my-work', tab })).toBe(`#/home/${tab}`);
  });

  it.each(['a/b', 'a b', '100%', 'Vṛkṣāsana', '#', '?', 'edit'])('carries the id "%s" unharmed', (id) => {
    const route: KnownRoute = { page: 'asana-editor', id };
    expect(parseRoute(formatRoute(route))).toEqual(route);
  });

  it('keeps the data of a link exactly as it came, also when a messenger broke it', () => {
    expect(parseRoute('#/i/1.abc%20/def')).toEqual({ page: 'receive', data: '1.abc%20/def' });
  });
});

describe('the start of the app', () => {
  it.each(['', '#', '#/'])('"%s" opens Home', (address) => {
    expect(parseRoute(address)).toEqual({ page: 'home' });
  });
});

describe('an address no page has', () => {
  it.each([
    '#/sheet/flow/asana', '#/sheet/flow/asana/1', '#/sheet/flow/asana/0-1', '#/sheet/flow/asana/1-1/edit',
    '#/sheet/flow/edit/asana', '#/sheet/flow/edit/asana/1', '#/sheet/flow/edit/asana/0-1', '#/sheet/flow/edit/asana/1-x', '#/sheet/%E0%A4%A/edit/asana/1-1',
    '#/nothing', '#library', '#/asanas/', '#/asanas/more', '#/Library', '#/home/', '#/home/poses', '#/home/asanas/more',
    '#/asana', '#/asana/', '#/asana//edit', '#/asana/vrksasana/nothing', '#/asana/vrksasana/edit/more', '#/asana/%E0%A4%A',
    '#/i', '#/i/', '#/p/abc', '#/s/abc', '#/toString', '#/asana/x/constructor',
  ])('%s is unknown, and says so', (address) => {
    expect(parseRoute(address)).toEqual({ page: 'unknown', address });
  });
});

describe('what the frame says about a page', () => {
  it('has a title for every page, the unknown one included', () => {
    const routes = [...Object.values(ADDRESSES).map(([, route]) => route), parseRoute('#/nothing')];
    expect(routes.filter((route) => !pageOf(route).title)).toEqual([]);
  });

  it('marks an object of the teacher under Home, on each of its pages', () => {
    const isOwn = ({ kind, id }: { readonly kind: string; readonly id: string }): boolean => ['pose tree-k7q2m', 'sheet monday-p3x9d'].includes(`${kind} ${id}`);
    expect(placeOf({ page: 'asana', id: 'tree-k7q2m' }, isOwn)).toBe('home');
    expect(placeOf({ page: 'sheet-print', id: 'monday-p3x9d' }, isOwn)).toBe('home');
    expect(placeOf({ page: 'asana', id: 'vrksasana' }, isOwn)).toBe('asanas');
    expect(placeOf({ page: 'sheet', id: 'tree-k7q2m' }, isOwn)).toBe('asanas');
  });

  it('marks neither place while nobody knows whose object it is', () => {
    expect(placeOf({ page: 'asana', id: 'vrksasana' }, undefined)).toBeUndefined();
    expect(placeOf({ page: 'asanas' }, undefined)).toBe('asanas');
    expect(placeOf({ page: 'sheet-builder', id: 'x' }, undefined)).toBe('home');
  });

  it('marks the place a page belongs to, and none for a page that belongs to neither', () => {
    expect(pageOf({ page: 'asana', id: 'vrksasana' }).place).toBe('asanas');
    expect(pageOf({ page: 'sheet-builder', id: 'x' }).place).toBe('home');
    expect(pageOf({ page: 'receive', data: '1.x' }).place).toBeUndefined();
    expect(pageOf(parseRoute('#/nothing')).place).toBeUndefined();
  });
});
