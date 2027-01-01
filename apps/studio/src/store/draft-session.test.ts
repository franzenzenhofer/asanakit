import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { stance } from '../../tests/save-documents.js';
import { bundledText, libraryHash } from '../../tests/store-documents.js';
import type { ContentHash } from '../engine/documents.js';
import { hashOf } from '../engine/membership.js';
import type { StoreChange } from './change.js';
import type { AsanaDraft } from './draft-record.js';
import { openDraft, type Draftable, type DraftSession } from './draft-session.js';
import { StoreError } from './faults.js';
import { saveOpenWork } from './open-work.js';

/** What the session asks of the store, kept in memory. How the database itself answers is in `draft-session.browser.test.ts`. */
class DraftShelf {
  readonly drafts = new Map<string, AsanaDraft>();
  trouble: Error | undefined;

  readonly draft = (id: string): Promise<AsanaDraft | undefined> => Promise.resolve(this.drafts.get(id));

  readonly change = ([change]: readonly StoreChange[]): Promise<never> => {
    if (this.trouble !== undefined) return Promise.reject(this.trouble);
    if (change?.do === 'keep-draft') this.drafts.set(change.draft.id, change.draft);
    if (change?.do === 'end-draft') this.drafts.delete(change.was.id);
    return Promise.resolve([change?.do === 'keep-draft' ? change.draft : undefined] as never);
  };
}

const FULL = new StoreError({ code: 'storage-full' });

let shelf: DraftShelf;
let page: EventTarget & { visibilityState?: string };
let tab: EventTarget;

beforeEach(() => {
  shelf = new DraftShelf();
  page = new EventTarget();
  tab = new EventTarget();
  vi.stubGlobal('document', page);
  vi.stubGlobal('window', tab);
});

afterEach(async () => {
  shelf.trouble = undefined;
  await saveOpenWork();
  vi.unstubAllGlobals();
});

const own = async (): Promise<Draftable> => ({ source: { id: 'stance-k7q2m', hash: await hashOf({ text: stance(10) }) }, original: { text: stance(10) }, isMine: true });
const tree = async (): Promise<Draftable> => ({ source: { id: 'vrksasana', hash: await libraryHash('vrksasana') as ContentHash }, original: { text: bundledText('vrksasana') }, isMine: false });
const open = (asana: Draftable): Promise<DraftSession> => openDraft(shelf, asana);

const bend = (session: DraftSession, knee: number): void => session.change((asana) => ({ ...asana, figure: { ...asana.figure, aim: {}, joints: { ...asana.figure?.joints, shinL: knee } } }));

describe('what a session knows of its asana', () => {
  it('is where the original is, and the base of a variation', async () => {
    const mine = await open(await own());
    expect([mine.address, mine.base, mine.bases]).toEqual([{ kind: 'pose', id: 'stance-k7q2m' }, undefined, []]);
    const asana = await tree();
    const step = await open({ ...asana, source: { ...asana.source, at: { sheet: 'tuesday', place: { section: 0, step: 1 } } } });
    expect([step.address, step.base?.id, step.bases]).toEqual([{ kind: 'sheet', id: 'tuesday', asana: 'vrksasana' }, 'vrksasana', [bundledText('vrksasana')]]);
  });

  it('is never another id, and nothing after it was closed', async () => {
    const session = await open(await own());
    expect(() => session.change((asana) => ({ ...asana, id: 'other' }))).toThrow('cannot turn');
    await session.close();
    expect(session.closed.aborted).toBe(true);
    expect(() => bend(session, 20)).toThrow('this session is closed');
  });
});

describe('a gesture', () => {
  it('is one step back, and one that ends where the work began is no change', async () => {
    const session = await open(await own());
    const heard = vi.fn();
    const stop = session.subscribe(heard);
    session.beginGesture();
    expect(session.state).toMatchObject({ isChanged: false, canUndo: true });
    bend(session, 20);
    bend(session, 30);
    expect(session.state.isChanged).toBe(true);
    session.endGesture();
    session.undo();
    expect(session.state).toMatchObject({ isChanged: false, canUndo: false, canRedo: true });
    session.redo();
    expect(session.state.document.figure?.joints?.shinL).toBe(30);
    session.beginGesture();
    bend(session, 10);
    session.endGesture();
    expect(session.state.isChanged).toBe(false);
    session.endGesture();
    expect(heard).toHaveBeenCalled();
    stop();
    heard.mockClear();
    bend(session, 50);
    expect(heard).not.toHaveBeenCalled();
  });
});

describe('the draft', () => {
  it('is written when the hands rest, is found again, and goes with the way back', async () => {
    const session = await open(await tree());
    bend(session, 40);
    expect(session.state.saving).toBe('waiting');
    await vi.waitFor(() => expect(shelf.drafts.size).toBe(1));
    expect((await session.save()).saving).toBe('saved');
    session.type({ text: 'half', beside: 'before' });
    await session.close();
    const again = await open(await tree());
    expect(again.state).toMatchObject({ isChanged: true, typed: { text: 'half' }, document: { figure: { joints: { shinL: 40 } } }, draft: { id: 'vrksasana' } });
    const undo = again.discard();
    await again.save();
    expect(shelf.drafts.size).toBe(0);
    undo();
    await again.save();
    expect(shelf.drafts.get('vrksasana')).toMatchObject({ typed: { text: 'half' } });
  });

  it('that was never written has nothing to end', async () => {
    const session = await open(await own());
    bend(session, 40);
    bend(session, 10);
    expect(await session.save()).toMatchObject({ saving: 'saved', isChanged: false });
    session.type({ text: 'half', beside: 'before' });
    session.type(undefined);
    expect((await session.save()).saving).toBe('saved');
    session.change((asana) => ({ ...asana, name: 'Other' }));
    session.change((asana) => ({ ...asana, name: 'Short stance' }));
    expect((await session.save()).saving).toBe('saved');
    expect(shelf.drafts.size).toBe(0);
  });

  it('that finds no room stays on the screen, keeps the page open, and is written when somebody asks again', async () => {
    const session = await open(await own());
    const leaving = (): boolean => tab.dispatchEvent(new Event('beforeunload', { cancelable: true }));
    expect(leaving()).toBe(true);
    shelf.trouble = FULL;
    bend(session, 40);
    expect(leaving()).toBe(true);
    expect(await session.close()).toMatchObject({ saving: 'failed', fault: { code: 'storage-full' } });
    expect(session.closed.aborted).toBe(false);
    expect(leaving()).toBe(false);
    shelf.trouble = undefined;
    expect(await session.keepMine()).toMatchObject({ saving: 'saved', draft: { name: 'Short stance' } });
  });

  it('does not hide a mistake of the program', async () => {
    const session = await open(await own());
    bend(session, 40);
    shelf.trouble = new TypeError('a mistake');
    await expect(session.save()).rejects.toThrow('a mistake');
  });

  it('is written at once when the page is hidden or goes, and not when it is shown', async () => {
    const session = await open(await own());
    bend(session, 40);
    page.visibilityState = 'visible';
    page.dispatchEvent(new Event('visibilitychange'));
    expect(shelf.drafts.size).toBe(0);
    page.visibilityState = 'hidden';
    page.dispatchEvent(new Event('visibilitychange'));
    expect(shelf.drafts.size).toBe(1);
    bend(session, 50);
    bend(session, 60);
    tab.dispatchEvent(new Event('pagehide'));
    expect((await session.save()).draft?.now.text).toContain('shinL: 60');
  });
});
