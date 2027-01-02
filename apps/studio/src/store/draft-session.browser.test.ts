import { randomBytes } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser, BrowserContext, JSHandle, Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { launch, launchWithProfile } from '../../tests/browser/chromium.js';
import { everythingIn, loadDrafts, openDraftIn, tellDraft } from '../../tests/browser/draft-tab.js';
import { bend, rename, rested } from '../../tests/browser/session-tab.js';
import { openStoreIn, openTab } from '../../tests/browser/store-tab.js';
import { limitStorage, secureStudio } from '../../tests/browser/studio.js';
import { daySheet, stance, STANCE } from '../../tests/save-documents.js';
import { asanaHash, bundledText, libraryHash, mine } from '../../tests/store-documents.js';
import type { ContentHash } from '../engine/documents.js';
import type { Draftable, DraftSession } from './draft-session.js';
import type { ObjectStore } from './objects.js';

let browser: Browser;
let context: BrowserContext;
let page: Page;
let store: ObjectStore;

beforeAll(async () => {
  browser = await launch();
});

afterAll(() => browser.close());

beforeEach(async () => {
  context = await browser.newContext();
  ({ page, store } = await openTab(context));
});

afterEach(() => context.close());

const tree = async (): Promise<Draftable> =>
  ({ source: { id: 'vrksasana', hash: await libraryHash('vrksasana') as ContentHash }, original: { text: bundledText('vrksasana') }, isMine: false });

/** An own asana, written whole, as it is in a sheet or among the asanas. */
const own = async (): Promise<Draftable> => ({ source: { id: 'stance-k7q2m', hash: await asanaHash(stance(10)) as ContentHash }, original: { text: stance(10) }, isMine: true });

const open = async (asana: Draftable, tab = page): Promise<JSHandle<DraftSession>> => openDraftIn(await loadDrafts(tab), asana);

const type = (session: JSHandle<DraftSession>, text: string): Promise<void> => session.evaluate((inPage, given) => inPage.type({ text: given, beside: 'before' }), text);

describe('a change that nobody saves', () => {
  it('is there after the browser was closed and opened without a connection, and every sheet is byte for byte the same', async () => {
    const profile = await mkdtemp(join(tmpdir(), 'studio-profile-'));
    const first = await launchWithProfile(profile);
    const tab = await openTab(first);
    const [stored] = await tab.store.change([
      { do: 'add', ...mine(stance(10)) }, { do: 'add', ...mine(await daySheet('tuesday', [STANCE, 'pose: savasana'])) }, { do: 'add', ...mine(await daySheet('sunday', [STANCE])) },
    ]);
    const { objects, versions } = await everythingIn(tab.page);
    const asana = { source: { id: stored.id, hash: stored.hash, at: { sheet: 'tuesday', place: { section: 0, step: 0 } } }, original: { text: stored.text }, isMine: true };
    const session = await open(asana, tab.page);
    await bend(session, 20, 40);
    await type(session, 'half a tho');
    await tab.page.waitForTimeout(1000);
    await first.close();

    const second = await launchWithProfile(profile);
    const later = await second.newPage();
    await later.goto(secureStudio());
    const modules = await loadDrafts(later);
    await second.setOffline(true);
    const again = await openDraftIn(modules, asana);
    expect(await again.evaluate(({ state }) => state)).toMatchObject({
      saving: 'saved', isChanged: true, document: { id: stored.id, figure: { joints: { shinL: 40 } } }, typed: { text: 'half a tho' }, draft: { source: asana.source },
    });
    expect(await everythingIn(later)).toMatchObject({ objects, versions, drafts: { keys: [`${stored.id}@tuesday.0.0`] } });
    await second.close();
    await rm(profile, { recursive: true, force: true });
  });

  it('makes no asana of the teacher, and the draft of a bundled one keeps the id that it will be saved with', async () => {
    const session = await open(await tree());
    expect((await store.drafts()).drafts).toEqual([]);
    await bend(session, 40);
    const { document, draft } = await rested(session) as Awaited<ReturnType<typeof tellDraft>>;
    expect(document).toMatchObject({ name: 'Tree Pose', id: expect.stringMatching(/^tree-pose-[a-z2-9]{5}$/) as string });
    expect(draft).toMatchObject({ id: 'vrksasana', name: 'Tree Pose', now: { base: bundledText('vrksasana') } });
    expect(await store.list()).toEqual({ objects: [], unreadable: [] });
    const again = await open(await tree());
    expect((await again.evaluate(({ state }) => state)).document).toEqual(document);
  });

  it('is one draft for a page and another one for a step', async () => {
    const asana = await tree();
    await tellDraft(await bent(await open(asana)), 'close');
    await tellDraft(await bent(await open({ ...asana, source: { ...asana.source, at: { sheet: 'tuesday', place: { section: 0, step: 2 } } } })), 'close');
    expect((await store.drafts()).drafts.map(({ id }) => id).sort()).toEqual(['vrksasana', 'vrksasana@tuesday.0.2']);
  });
});

const bent = async (session: JSHandle<DraftSession>): Promise<JSHandle<DraftSession>> => {
  await bend(session, 40);
  return session;
};

describe('an asana that is again what it was', () => {
  it('has no draft, after an undo and after the way back by hand', async () => {
    const session = await open(await tree());
    await bend(session, 40);
    expect((await tellDraft(session, 'save')).draft).toBeDefined();
    await tellDraft(session, 'undo');
    expect(await tellDraft(session, 'save')).toMatchObject({ saving: 'saved', isChanged: false });
    expect((await store.drafts()).drafts).toEqual([]);
    const figure = await session.evaluate(({ state }) => state.document.figure);
    await bend(session, 50);
    expect((await tellDraft(session, 'save')).isChanged).toBe(true);
    await session.evaluate((inPage, first) => inPage.change((pose) => ({ ...pose, figure: structuredClone(first) })), figure);
    expect(await tellDraft(session, 'save')).toMatchObject({ isChanged: false });
    expect((await store.drafts()).drafts).toEqual([]);
  });

  it('is so after "Discard changes", and Undo of that brings all of it back', async () => {
    const session = await open(await tree());
    await bend(session, 40);
    await type(session, 'half');
    await tellDraft(session, 'save');
    const during = await session.evaluate(async (inPage) => {
      const undo = inPage.discard();
      const gone = await inPage.save();
      undo();
      return [gone, await inPage.save()] as const;
    });
    expect(during[0]).toMatchObject({ isChanged: false, saving: 'saved' });
    expect(during[0]).not.toHaveProperty('typed');
    expect(during[0]).not.toHaveProperty('draft');
    expect(during[1]).toMatchObject({ isChanged: true, typed: { text: 'half' }, document: { figure: { joints: { shinL: 40 } } } });
    expect((await store.drafts()).drafts).toHaveLength(1);
  });
});

it('a session knows where its original is, and what a variation is made from', async () => {
  const known = (session: JSHandle<DraftSession>): Promise<unknown> => session.evaluate(({ source: { id, at }, base, bases }) => ({ id, at, base: base?.id, bases }));
  expect(await known(await open(await own()))).toEqual({ id: 'stance-k7q2m', at: undefined, base: undefined, bases: [] });
  const asana = await tree();
  const step = await open({ ...asana, source: { ...asana.source, at: { sheet: 'tuesday', place: { section: 0, step: 1 } } } });
  expect(await known(step)).toEqual({ id: 'vrksasana', at: { sheet: 'tuesday', place: { section: 0, step: 1 } }, base: 'vrksasana', bases: [bundledText('vrksasana')] });
});

describe('a gesture', () => {
  it('is one step back, however many events it has', async () => {
    const session = await open(await own());
    expect(await tellDraft(session, 'beginGesture')).toMatchObject({ isChanged: false, canUndo: true });
    await bend(session, 20, 30);
    expect(await tellDraft(session, 'endGesture')).toMatchObject({ isChanged: true, canUndo: true, document: { figure: { joints: { shinL: 30 } } } });
    expect(await tellDraft(session, 'undo')).toMatchObject({ isChanged: false, canUndo: false, canRedo: true, document: { figure: { joints: { shinL: 10 } } } });
    expect(await tellDraft(session, 'redo')).toMatchObject({ isChanged: true, document: { figure: { joints: { shinL: 30 } } } });
  });

  it('that ends where the work began leaves no change and no draft', async () => {
    const session = await open(await own());
    await bend(session, 30);
    expect((await tellDraft(session, 'save')).draft).toBeDefined();
    await tellDraft(session, 'beginGesture');
    await bend(session, 20, 10);
    expect(await tellDraft(session, 'endGesture')).toMatchObject({ isChanged: false });
    expect(await tellDraft(session, 'save')).toMatchObject({ isChanged: false, saving: 'saved' });
    expect((await store.drafts()).drafts).toEqual([]);
  });
});

it.each(['pagehide', 'visibilitychange'])('is written at once when the page is hidden, which "%s" tells', async (event) => {
  const session = await open(await own());
  // In one task, so that the rest of 300 milliseconds cannot be over. No page of a headless browser is ever hidden, so the test says it for the browser.
  const states = await session.evaluate(async (inPage, name) => {
    const tell = (): boolean => (name === 'pagehide' ? window : document).dispatchEvent(new Event(name));
    inPage.change((asana) => ({ ...asana, name: 'Long stance' }));
    if (name === 'visibilitychange') tell();
    const shown = inPage.state.draft;
    Object.defineProperty(document, 'visibilityState', { value: 'hidden' });
    const began = performance.now();
    tell();
    await new Promise<void>((resolve) => { inPage.subscribe(() => { if (inPage.state.saving === 'saved') resolve(); }); });
    return { shown, took: performance.now() - began, draft: inPage.state.draft?.name };
  }, event);
  expect(states).toMatchObject({ shown: undefined, draft: 'Long stance' });
  expect(states.took).toBeLessThan(300);
});

it('work that finds no room stays open when it is closed, the browser asks before the tab goes, and it is written later', async () => {
  const full = await browser.newContext();
  const tab = await full.newPage();
  await tab.goto(secureStudio());
  await limitStorage(tab, 1_000_000);
  const session = await open(await own(), tab);
  await bend(session, 40);
  const { draft } = await tellDraft(session, 'save');
  const description = randomBytes(1_500_000).toString('hex');
  await session.evaluate((inPage, text) => inPage.change((asana) => ({ ...asana, description: text })), description);
  expect(await tellDraft(session, 'close')).toMatchObject({ saving: 'failed', fault: { code: 'storage-full' }, draft });
  expect(await session.evaluate(({ closed }) => closed.aborted)).toBe(false);

  // A browser asks only for a page that somebody has touched.
  await tab.mouse.click(5, 5);
  const asked = tab.waitForEvent('dialog');
  await tab.close({ runBeforeUnload: true });
  const question = await asked;
  expect(question.type()).toBe('beforeunload');
  await question.dismiss();

  await limitStorage(tab, 100_000_000);
  const kept = await tellDraft(session, 'keepMine');
  expect(kept).toMatchObject({ saving: 'saved' });
  expect(kept.draft?.now.text).toContain(description);
  expect((await (await openStoreIn(tab)).drafts()).drafts).toEqual([kept.draft]);
  const closed = tab.waitForEvent('close');
  await tab.close({ runBeforeUnload: true });
  await closed;
  await full.close();
});

it('a draft that another tab has changed is not written over before somebody says so', async () => {
  const session = await open(await tree());
  await bend(session, 40);
  await tellDraft(session, 'save');
  const other = (await openTab(context)).page;
  const theirs = await open(await tree(), other);
  await bend(theirs, 60);
  const { draft } = await tellDraft(theirs, 'save');
  await bend(session, 20);
  expect(await tellDraft(session, 'save')).toMatchObject({ saving: 'failed', fault: { code: 'changed-elsewhere', object: { kind: 'draft' } }, document: { figure: { joints: { shinL: 20 } } } });
  expect((await store.drafts()).drafts).toEqual([draft]);
  expect(await tellDraft(session, 'keepMine')).toMatchObject({ saving: 'saved' });
  expect((await store.drafts()).drafts[0]?.now.text).toContain('shinL: 20');
});

it('an asana without a name stays on the screen, and the draft of before stays in the store', async () => {
  const session = await open(await tree());
  await bend(session, 40);
  const { draft } = await tellDraft(session, 'save');
  await rename(session, '');
  expect(await tellDraft(session, 'save')).toMatchObject({ saving: 'failed', fault: { code: 'not-a-document' }, document: { name: '' } });
  expect((await store.drafts())).toEqual({ drafts: [draft], unreadable: [] });
  await rename(session, 'My tree');
  expect(await tellDraft(session, 'save')).toMatchObject({ saving: 'saved', draft: { name: 'My tree' } });
});

it('a list of sheets knows which one was opened last, also after a reload', async () => {
  await page.evaluate("import('/recent.js').then(async ({ noteOpened }) => { await noteOpened('sunday'); await new Promise((r) => setTimeout(r, 5)); await noteOpened('tuesday'); })");
  await page.reload();
  store = await openStoreIn(page);
  for (const id of ['sunday', 'tuesday', 'friday']) await store.change([{ do: 'add', ...mine(await daySheet(id, ['pose: savasana'])) }]);
  const { objects } = await store.list();
  const ids = await page.evaluate(`import('/recent.js').then(async ({ openedTimes, lastOpenedFirst }) => lastOpenedFirst(${JSON.stringify(objects)}, await openedTimes()).map(({ id }) => id))`);
  expect(ids).toEqual(['tuesday', 'sunday', 'friday']);
});
