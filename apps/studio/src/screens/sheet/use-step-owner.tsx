import { useCallback, useMemo } from 'preact/hooks';
import type { ReadSection, ReadStep } from '../../engine/sheet-reading.js';
import type { ObjectStore } from '../../store/objects.js';
import type { Owned } from '../../ui/owner-words.js';
import { useStored } from '../use-stored.js';

/** Whose the asana of a step is. One that the sheet has not itself belongs to the Library. */
export type StepOwner = (step: ReadStep) => Owned;

const carriedIn = (sections: readonly ReadSection[]): string =>
  [...new Set(sections.flatMap(({ steps }) => steps.flatMap(({ carries }) => carries ?? [])))].toSorted().join(' ');

/**
 * An asana that a sheet has itself belongs to whoever the sheet is from, unless the store knows that somebody sent it. It stays the same
 * function as long as it says the same.
 */
export const useStepOwner = (sections: readonly ReadSection[], origin: Owned['origin']): StepOwner => {
  const carried = useMemo(() => carriedIn(sections), [sections]);
  const load = useCallback(async (store: ObjectStore): Promise<string> => {
    const found = await Promise.all(carried.split(' ').filter((id) => id !== '').map((id) => store.read('pose', id)));
    return found.flatMap((object) => (object?.origin === 'received' ? [object.id] : [])).join(' ');
  }, [carried]);
  const { answer } = useStored(load);
  const received = answer && 'value' in answer ? answer.value : '';
  return useMemo(() => {
    const sent = new Set(received.split(' '));
    const originOf = (id: string): Owned['origin'] => (sent.has(id) ? 'received' : origin);
    return ({ carries, words: { name } }) => ({ kind: 'pose', name, origin: carries === undefined ? 'library' : originOf(carries) });
  }, [received, origin]);
};
