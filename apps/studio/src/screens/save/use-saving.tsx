import { useEffect, useMemo } from 'preact/hooks';
import { newSheet } from '../../remix/new-sheet.js';
import { planSave, undoSave, type SavePlan } from '../../remix/save.js';
import { firstTicks, isSaved, saveList, type SaveList, type Ticks } from '../../remix/save-list.js';
import { formatRoute, goTo, openedFrom, replaceRoute, type KnownRoute } from '../../router.js';
import { StoreError } from '../../store/faults.js';
import type { Answer } from '../../store/follow.js';
import type { ObjectStore } from '../../store/objects.js';
import { currentSettings } from '../../store/settings.js';
import type { Message } from '../../ui/message.js';
import { useStored } from '../use-stored.js';
import { handOver, takeOver, type Done } from './hand-over.js';
import { offerLoader, type Load, type Offer, type Shown } from './load-offer.js';
import { useWriting, type Writing } from './use-writing.js';
import { savedWords, UNDONE } from './words.js';

export interface Saving extends Omit<Writing, 'write' | 'tell'> {
  /** Undefined until the store has answered. */
  readonly offer: Answer<Offer> | undefined;
  readonly retry: () => void;
  readonly openList: () => void;
  /** One tap. It goes into General, and where it is in a sheet by now, the list opens instead. */
  readonly saveNow: () => void;
  /** As it is ticked. The answer is the id that the asana is saved with, and undefined after a fault. */
  readonly saveTicks: (ticked: Ticked) => Promise<string | undefined>;
}

/** The page that saves. */
export interface SavingPage extends Shown {
  /** The sheet that the asana was opened from. */
  readonly series?: string | undefined;
  /** Opens the list. */
  readonly list: KnownRoute;
  /** The editor, where the asana is open there. */
  readonly editor?: KnownRoute;
}

/** What somebody has chosen in the list. */
export interface Ticked {
  readonly list: SaveList;
  readonly ticks: Ticks;
  /** The name of a new sheet that the asana comes into too. */
  readonly newName?: string;
}

const store = async (into: ObjectStore, plan: SavePlan): Promise<Done> =>
  ({ plan, stored: plan.changes.length === 0 ? [] : await into.change(plan.changes) });

/** With what is stored at this moment. Undefined when a sheet shows the asana already. */
const storeNow = async (into: ObjectStore, load: Load): Promise<Done | undefined> => {
  const { list, refused } = await load(into);
  if (isSaved(list)) return undefined;
  if (refused !== undefined) throw new StoreError(refused);
  return store(into, await planSave(list, firstTicks(list)));
};

/** The new sheet comes first, because it is what somebody has just named. */
const planTicked = async ({ list, ticks, newName }: Ticked): Promise<SavePlan> => {
  if (newName === undefined) return planSave(list, ticks);
  const { sheets } = await saveList(list.savable, [newSheet(await currentSettings(), newName)]);
  return planSave({ ...list, sheets: [...sheets, ...list.sheets] }, new Set([...ticks, ...sheets.flatMap(({ rows }) => rows.map(({ key }) => key))]));
};

/** Only a bundled series can be copied, and only its own steps lead here. */
export const seriesBehind = (): string | undefined => {
  const from = openedFrom();
  return from !== undefined && 'id' in from && from.page.startsWith('sheet') ? from.id : undefined;
};

/** Whether the asana has no page without this Save: it was a draft of another one. */
const isMade = ({ changes, asana: { id } }: SavePlan): boolean => changes.some((change) => change.do === 'end-draft' && change.was.source.id !== id);

/** An asana that this Save has made is gone after its Undo, and the draft is there again. So that leads back to the editor. */
const undoWith = ({ write }: Writing, { plan, stored, editor }: Done) => async (): Promise<void> => {
  const done = await write((into) => into.change(undoSave(plan, stored)), {
    say: () => ({ text: UNDONE, tone: 'done', actions: [] }), failed: 'ready',
  });
  if (done === undefined || editor === undefined || !isMade(plan)) return;
  handOver(formatRoute(editor), 'undone');
  replaceRoute(editor);
};

/** Everything that the button of an asana and its list "Save to" do. The page has it, so that Undo is there when the list has closed. */
export const useSaving = ({ id, draft, source, series, list, editor }: SavingPage): Saving => {
  const load = useMemo(() => offerLoader({ id, draft, source }, series), [id, draft, source, series]);
  const { answer: offer, retry } = useStored(load);
  const writing = useWriting(offer);
  const openList = (): void => goTo(list);

  const say = (done: Done, more: Message['actions'] = []): Message | undefined => (done.plan.changes.length === 0
    ? undefined
    : { text: savedWords(done.plan), tone: 'done', actions: [{ label: 'Undo', run: () => void undoWith(writing, done)() }, ...more] });

  useEffect(() => {
    const deed = takeOver(formatRoute(editor ?? list));
    const said = deed === 'undone' ? { text: UNDONE, tone: 'done', actions: [] } as const : deed && say(deed);
    if (said !== undefined) writing.tell(said);
  }, []);

  const saveNow = async (): Promise<void> => {
    const done = await writing.write(async (into) => ({ now: await storeNow(into, load) }), {
      say: ({ now }) => now && say(now, [{ label: 'Other sheets', run: openList }]), failed: 'failed',
    });
    if (done !== undefined && done.now === undefined) openList();
  };

  const saveTicks = async (ticked: Ticked): Promise<string | undefined> => {
    const done = await writing.write(async (into) => store(into, await planTicked(ticked)), { say: (one) => say(one), failed: 'failed' });
    // After a fault the list may be an old one.
    if (done === undefined) retry();
    const savedAs = done?.plan.asana.id;
    // What was a draft is an asana now, and its page says so.
    if (done !== undefined && draft !== undefined) handOver(formatRoute({ page: 'asana-save', id: done.plan.asana.id }), { ...done, ...(editor === undefined ? {} : { editor }) });
    return savedAs;
  };

  const { step, message, dismiss, forgetFault } = writing;
  return { step, message, dismiss, forgetFault, offer, retry, openList, saveNow: () => void saveNow(), saveTicks };
};
