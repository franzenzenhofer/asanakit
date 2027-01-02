import { useCallback } from 'preact/hooks';
import { planSave, undoSave, type SavePlan } from '../../remix/save.js';
import { firstTicks, isSaved, type SaveList, type Ticks } from '../../remix/save-list.js';
import { goTo } from '../../router.js';
import { StoreError } from '../../store/faults.js';
import type { Answer } from '../../store/follow.js';
import type { ObjectStore } from '../../store/objects.js';
import type { Message } from '../../ui/message.js';
import { useStored } from '../use-stored.js';
import { loadOffer, type Offer } from './load-offer.js';
import { useWriting, type Writing } from './use-writing.js';
import { replacedWords, savedWords, UNDONE } from './words.js';

export interface Saving extends Omit<Writing, 'write'> {
  /** Undefined until the store has answered. */
  readonly offer: Answer<Offer> | undefined;
  readonly retry: () => void;
  readonly openList: () => void;
  /** One tap. It goes into General, and where it is in a sheet by now, the list opens instead. */
  readonly saveNow: () => void;
  /** As it is ticked. The answer says whether it is done. */
  readonly saveTicks: (list: SaveList, ticks: Ticks) => Promise<boolean>;
}

interface Done {
  readonly plan: SavePlan;
  /** What the store has answered. */
  readonly stored: readonly unknown[];
}

const store = async (into: ObjectStore, plan: SavePlan): Promise<Done> =>
  ({ plan, stored: plan.changes.length === 0 ? [] : await into.change(plan.changes) });

/** What the tick takes out of a sheet, unless it is an earlier version of the same asana. */
const replacedBy = ({ savable: { asana }, sheets }: SaveList, ticks: Ticks): readonly string[] =>
  sheets.flatMap(({ rows }) => rows.flatMap(({ key, does, pose, name }) => (does === 'replaces' && ticks.has(key) && pose !== asana.pose.id ? [name ?? ''] : [])));

/** With what is stored at this moment. Undefined when a sheet shows the asana already. */
const storeNow = async (into: ObjectStore, id: string): Promise<(Done & { readonly replaced: readonly string[] }) | undefined> => {
  const { list, refused } = await loadOffer(into, id);
  if (isSaved(list)) return undefined;
  if (refused !== undefined) throw new StoreError(refused);
  const ticks = firstTicks(list);
  return { ...await store(into, await planSave(list, ticks)), replaced: replacedBy(list, ticks) };
};

const undoWith = ({ write }: Writing, { plan, stored }: Done) => (): void => void write((into) => into.change(undoSave(plan, stored)), {
  say: () => ({ text: UNDONE, tone: 'done', actions: [] }), failed: 'ready',
});

/** Everything that the button of an asana and its list "Save to" do. The page has it, so that Undo is there when the list has closed. */
export const useSaving = (id: string): Saving => {
  const { answer: offer, retry } = useStored(useCallback((from: ObjectStore) => loadOffer(from, id), [id]));
  const writing = useWriting(offer);
  const openList = (): void => goTo({ page: 'asana-save', id });

  const say = (done: Done, more: Message['actions'] = [], addition = ''): Message | undefined => (done.plan.changes.length === 0
    ? undefined
    : { text: `${savedWords(done.plan)}${addition}`, tone: 'done', actions: [{ label: 'Undo', run: undoWith(writing, done) }, ...more] });

  const saveNow = async (): Promise<void> => {
    const done = await writing.write(async (into) => ({ now: await storeNow(into, id) }), {
      say: ({ now }) => now && say(now, [{ label: 'Other sheets', run: openList }], replacedWords(now.replaced)), failed: 'failed',
    });
    if (done !== undefined && done.now === undefined) openList();
  };

  const saveTicks = async (list: SaveList, ticks: Ticks): Promise<boolean> =>
    await writing.write(async (into) => store(into, await planSave(list, ticks)), { say: (done) => say(done), failed: 'failed' }) !== undefined;

  const { step, message, dismiss, forgetFault } = writing;
  return { step, message, dismiss, forgetFault, offer, retry, openList, saveNow: () => void saveNow(), saveTicks };
};
