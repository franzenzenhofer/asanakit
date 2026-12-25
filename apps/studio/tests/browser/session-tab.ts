import type { BrowserContext, JSHandle, Page } from 'playwright';
import type { DocumentKind } from '../../src/engine/documents.js';
import type { Source } from '../../src/engine/work.js';
import type { ObjectStore } from '../../src/store/objects.js';
import type { StoredObject } from '../../src/store/record.js';
import type { Session, SessionState } from '../../src/store/session.js';
import { openTab } from './store-tab.js';

/** What the session asked of the real store, counted on the way there. */
export interface Writes {
  readonly all: number;
  readonly atOnce: number;
}

/** As text, because Vitest would turn an `import` in a function into one of its own, which no page knows. */
const OPEN = `(async (kind, object) => {
  const [{ openObjectStore }, { openSession }] = await Promise.all([import('/objects.js'), import('/session.js')]);
  const store = await openObjectStore();
  const writes = window.writes = { all: 0, atOnce: 0 };
  let running = 0;
  const change = async (changes) => {
    writes.all += 1;
    running += 1;
    writes.atOnce = Math.max(writes.atOnce, running);
    try { return await store.change(changes); } finally { running -= 1; }
  };
  return openSession({ change }, kind, object);
})`;

interface Variation {
  readonly id: string;
  readonly name: string;
  readonly extends: { readonly id: string; readonly hash: `sha256:${string}` };
}

/** A tab in which one asana or one sheet is being changed. */
export interface SessionTab<Kind extends DocumentKind = 'pose'> {
  readonly page: Page;
  readonly store: ObjectStore;
  readonly session: JSHandle<Session<Kind>>;
}

type Open<Kind extends DocumentKind> = (kind: Kind, object: Source | StoredObject) => Promise<Session<Kind>>;

export const openSessionIn = async <Kind extends DocumentKind>(page: Page, kind: Kind, object: Source | StoredObject): Promise<JSHandle<Session<Kind>>> => {
  const open: JSHandle<Open<Kind>> = await page.evaluateHandle(OPEN);
  return open.evaluateHandle((inPage, given) => inPage(given.kind as Kind, given.object), { kind, object });
};

export const openSessionTab = async <Kind extends DocumentKind>(
  context: BrowserContext, kind: Kind, object: Source | StoredObject,
): Promise<SessionTab<Kind>> => {
  const { page, store } = await openTab(context);
  return { page, store, session: await openSessionIn(page, kind, object) };
};

export const writesOf = (page: Page): Promise<Writes> => page.evaluate('window.writes');

/** Bends the left knee to each of these angles, one change after the other in one task of the page. */
export const bend = (session: JSHandle<Session<'pose'>>, ...knees: readonly number[]): Promise<void> =>
  session.evaluate((inPage, angles) => {
    for (const shinL of angles) {
      inPage.change(({ figure, ...pose }) => ({
        // A bone has its angle in one of the two maps.
        ...pose, figure: { ...figure, joints: { ...figure?.joints, shinL }, aim: Object.fromEntries(Object.entries(figure?.aim ?? {}).filter(([bone]) => bone !== 'shinL')) },
      }));
    }
  }, knees);

export const rename = <Kind extends DocumentKind>(session: JSHandle<Session<Kind>>, name: string): Promise<void> =>
  session.evaluate((inPage, given) => inPage.change((document) => ({ ...document, name: given })), name);

/** Takes an asana out of a sheet, with all steps that show it. */
export const takeOut = (session: JSHandle<Session<'sheet'>>, id: string): Promise<void> =>
  session.evaluate((inPage, gone) => inPage.change((sheet) => ({
    ...sheet,
    sections: (sheet.sections ?? []).map((section) => ({ ...section, steps: section.steps.filter(({ pose }) => pose !== gone) })),
    poses: (sheet.poses ?? []).filter((entry) => entry.id !== gone),
  })), id);

/** Puts a variation into the list of a sheet and hands over the bases. */
export const putIn = (session: JSHandle<Session<'sheet'>>, variation: Variation, bases: readonly string[]): Promise<void> =>
  session.evaluate((inPage, given) => inPage.change((sheet) => ({ ...sheet, poses: [...sheet.poses ?? [], given.variation] }), given.bases), { variation, bases });

/** One call without arguments, such as an undo. The answer is the state after it. */
export const tell = <Kind extends DocumentKind>(
  session: JSHandle<Session<Kind>>, call: 'beginGesture' | 'endGesture' | 'undo' | 'redo' | 'save' | 'close',
): Promise<SessionState<Kind>> =>
  session.evaluate(async (inPage, name) => {
    await inPage[name]();
    return inPage.state;
  }, call);

export const stateOf = <Kind extends DocumentKind>(session: JSHandle<Session<Kind>>): Promise<SessionState<Kind>> =>
  session.evaluate(({ state }) => state);

/** The state when the session has stored everything by itself, or has failed to. After a failure it stays failed until the next try. */
export const rested = <Kind extends DocumentKind>(session: JSHandle<Session<Kind>>): Promise<SessionState<Kind>> =>
  session.evaluate((inPage) => new Promise((resolve) => {
    const look = (): void => {
      if (inPage.state.saving !== 'waiting') resolve(inPage.state);
    };
    inPage.subscribe(look);
    look();
  }));
