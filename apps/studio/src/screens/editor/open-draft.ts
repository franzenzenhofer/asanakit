/** Opens what the address of the editor leads to: an asana by its page, or the one that a step of a sheet shows. */
import { libraryPose } from '../../engine/library.js';
import { hashOf } from '../../engine/membership.js';
import { readSheet } from '../../engine/sheet-reading.js';
import { asanaSource, entryAt } from '../../engine/step-asana.js';
import type { StepPlace } from '../../engine/step-edits.js';
import { readWork, type Source, type Work } from '../../engine/work.js';
import { stepDraft } from '../../remix/find-draft.js';
import { formatRoute, parseRoute, type KnownRoute } from '../../router.js';
import type { DraftSource } from '../../store/draft-record.js';
import { openDraft, type DraftSession, type Draftable, type DraftState } from '../../store/draft-session.js';
import { objectStore } from '../../store/opened.js';
import { poseAt } from '../builder/places.js';
import { findWork } from '../sheet/load-sheet.js';
import type { Owned } from '../../ui/owner-words.js';
import { createDesk } from '../work/leaving.js';

export type EditorRoute = Extract<KnownRoute, { readonly page: 'asana-editor' | 'asana-editor-save' | 'sheet-asana' | 'sheet-asana-save' }>;

/** The editor without the list "Save to" over it. */
export const editorPage = (route: EditorRoute): EditorRoute =>
  ('step' in route ? { ...route, page: 'sheet-asana' } : { ...route, page: 'asana-editor' });

/** The list over the editor. */
export const listPage = (route: EditorRoute): EditorRoute =>
  ('step' in route ? { ...route, page: 'sheet-asana-save' } : { ...route, page: 'asana-editor-save' });

/** The sheet that the asana was opened from. */
interface AroundIt {
  readonly id: string;
  readonly name: string;
  readonly numbers: readonly number[];
  /** The step as it is now. Missing when the sheet is not one of the teacher, so nothing is put into it. */
  readonly at?: NonNullable<DraftSource['at']>;
}

/** An asana that is open in the editor. */
export interface OpenDraft {
  readonly session: DraftSession;
  /** As it was opened. */
  readonly original: Source;
  /** Whose it was when it was opened. */
  readonly origin: Owned['origin'];
  /** Where the original can be seen. Missing when it is nowhere else. */
  readonly originalPage?: KnownRoute | undefined;
  readonly sheet?: AroundIt;
  /** What it was made from is nowhere else any more, so the draft is the one place that has it. */
  readonly isAlone?: boolean;
  /** The address of its editor. */
  readonly key: string;
  readonly close: () => Promise<DraftState>;
}

type Opening = Omit<Draftable, 'isMine'> & Pick<OpenDraft, 'origin' | 'sheet'>;

/** An own asana says itself what it was made from. Any other one is the original of what is changed here. */
const originalPageOf = async ({ base, state: { document } }: DraftSession, { source: { id }, origin }: Opening): Promise<KnownRoute | undefined> => {
  const isHere = await findWork('pose', id) !== undefined;
  if (isHere && origin !== 'made-here') return { page: 'asana', id };
  const parent = document.derivedFrom?.[0]?.id ?? base?.id;
  if (parent === undefined) return undefined;
  if (isHere) return { page: 'asana-origin', id };
  return await findWork('pose', parent) === undefined ? undefined : { page: 'asana', id: parent };
};

/** A Save puts an own asana into a sheet as it is, and changes of any other one into a variation. */
const opened = async (key: string, asana: Opening): Promise<OpenDraft> => {
  const { original, origin, source, sheet } = asana;
  const session = await openDraft(await objectStore(), { source, original, isMine: origin === 'made-here' });
  return { session, original, origin, originalPage: await originalPageOf(session, asana), ...(sheet === undefined ? {} : { sheet }), key, close: () => session.close() };
};

const openPage = async (key: string, id: string): Promise<OpenDraft | undefined> => {
  const found = await findWork('pose', id);
  if (found !== undefined) return opened(key, { source: { id, hash: await hashOf(found.source) }, original: found.source, origin: found.origin });
  // What it was made from can be gone, such as an asana that came by a link, and so can the step where it was begun. The draft has all of it.
  const draft = await (await objectStore()).draft(id);
  if (draft === undefined) return undefined;
  // A draft begins as an asana of the teacher: as the own one that it was made from, or as a variation with an id of its own.
  const isAlone = await findWork('pose', draft.source.id) === undefined;
  return { ...await opened(key, { source: draft.source, original: draft.start, origin: 'made-here' }), isAlone };
};

interface StepOfSheet {
  readonly work: Work<'sheet'>;
  readonly place: StepPlace;
  readonly sheet: AroundIt;
}

const draftOfStep = async ({ work: { document }, sheet: { at } }: StepOfSheet, id: string): Promise<DraftSource | undefined> => {
  if (at === undefined) return undefined;
  const { drafts } = await (await objectStore()).drafts();
  return stepDraft(drafts, { id, at }, (one) => poseAt(document, one))?.source;
};

const openStep = async (key: string, { id, section, step }: Extract<EditorRoute, StepPlace>): Promise<OpenDraft | undefined> => {
  const found = await findWork('sheet', id);
  if (found === undefined) return undefined;
  const reading = await readSheet(found.source);
  const shown = reading.sections[section]?.steps[step];
  // Without a figure nobody knows what would be changed.
  if (shown === undefined || 'missing' in shown.figure) return undefined;
  const place = { section, step };
  const work = await readWork('sheet', found.source);
  const around: AroundIt = {
    id, name: work.document.name, numbers: shown.words.numbers, ...(found.origin === 'made-here' ? { at: { sheet: id, place } } : {}),
  };
  const entry = entryAt(work.document, place);
  const original = await asanaSource(work.document, entry, { pose: shown.figure.pose, bases: work.bases ?? [] });
  const stored = await (await objectStore()).read('pose', entry.id);
  // One that a sheet of the teacher alone has is changed itself too.
  const origin = stored?.origin ?? (libraryPose(entry.id) === undefined ? found.origin : 'library');
  const source = await draftOfStep({ work, place, sheet: around }, entry.id)
    ?? { id: entry.id, hash: await hashOf(original), ...(around.at === undefined ? {} : { at: around.at }) };
  return opened(key, { source, original, origin, sheet: around });
};

const openAt = (key: string): Promise<OpenDraft | undefined> => {
  const route = parseRoute(key) as EditorRoute;
  return 'step' in route ? openStep(key, route) : openPage(key, route.id);
};

/** Work is known here by the address of its editor, because a draft keeps that for as long as it is one. */
export const draftDesk = createDesk({ find: openAt, pageFor: (key) => parseRoute(key) as EditorRoute });

export const draftKey = (route: EditorRoute): string => formatRoute(editorPage(route));
