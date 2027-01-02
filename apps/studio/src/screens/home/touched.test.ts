import { describe, expect, it } from 'vitest';
import type { AsanaDraft } from '../../store/draft-record.js';
import type { Work } from '../my-work/cover.js';
import { touched } from './touched.js';

const at = (hour: number): string => `2026-12-25T${String(hour).padStart(2, '0')}:00:00.000Z`;

const sheet = (id: string, changed: number, steps = 3): Work => ({
  id, name: id, aliases: [], tags: [], steps,
  object: { kind: 'sheet', id, name: id, text: '', hash: 'sha256:0', earlierHashes: [], createdAt: at(1), changedAt: at(changed), origin: 'made-here' },
});

const draft = (id: string, changed: number): AsanaDraft =>
  ({ id, name: id, source: { id, hash: 'sha256:0' }, start: { text: '' }, now: { text: '' }, changedAt: at(changed) });

const ids = (all: readonly { readonly id: string }[]): string[] => all.map(({ id }) => id);

describe('what was touched last', () => {
  it('is nothing on a first visit', () => {
    expect(touched([], [], new Map())).toEqual({ last: undefined, sheets: [], drafts: [] });
  });

  it('is the sheet that was opened last, and the others follow without it', () => {
    const { last, sheets } = touched([sheet('a', 3), sheet('b', 2), sheet('c', 4)], [], new Map([['b', at(9)], ['a', at(8)]]));
    expect(last).toMatchObject({ kind: 'sheet', sheet: { id: 'b' } });
    expect(ids(sheets)).toEqual(['a', 'c']);
  });

  it('is a sheet that something was saved into, although another one was opened after it', () => {
    expect(touched([sheet('general', 10), sheet('b', 2)], [], new Map([['b', at(9)], ['general', at(5)]])).last).toMatchObject({ sheet: { id: 'general' } });
  });

  it('is an asana that is not finished, when it was changed after the last sheet was opened', () => {
    const { last, sheets, drafts } = touched([sheet('a', 3)], [draft('tree', 5), draft('crow', 9)], new Map([['a', at(8)]]));
    expect(last).toMatchObject({ kind: 'draft', draft: { id: 'crow' } });
    expect(ids(sheets)).toEqual(['a']);
    expect(ids(drafts)).toEqual(['tree']);
  });

  it('is the sheet again, when that was opened later, and the asana waits below', () => {
    const { last, drafts } = touched([sheet('a', 3)], [draft('tree', 5)], new Map([['a', at(8)]]));
    expect(last).toMatchObject({ kind: 'sheet' });
    expect(ids(drafts)).toEqual(['tree']);
  });

  it('is the asana of two at the same moment, because it waits', () => {
    expect(touched([sheet('a', 5)], [draft('tree', 5)], new Map()).last).toMatchObject({ kind: 'draft' });
  });

  it('is never a sheet without asanas, as long as there is another one or an asana that waits', () => {
    const { last, sheets } = touched([sheet('new', 9, 0), sheet('a', 3), sheet('b', 2)], [], new Map());
    expect(last).toMatchObject({ sheet: { id: 'a' } });
    expect(ids(sheets)).toEqual(['new', 'b']);
    expect(touched([sheet('new', 9, 0)], [draft('tree', 5)], new Map()).last).toMatchObject({ kind: 'draft' });
    expect(touched([sheet('new', 9, 0)], [], new Map()).last).toMatchObject({ sheet: { id: 'new' } });
  });
});
