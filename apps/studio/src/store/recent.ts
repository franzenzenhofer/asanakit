/** Which sheets were opened last on this device, for lists that begin with them. Nothing tells of it, because nothing was changed. */
import { answerOf, inStores } from './db.js';
import { lastChangedFirst, type StoredObject } from './record.js';

/** By the id of a sheet a point in time as `2026-12-25T18:30:00.000Z`. */
export type OpenedTimes = ReadonlyMap<string, string>;

/** To be called when the page or the builder of an own sheet opens. */
export const noteOpened = async (sheet: string): Promise<void> => {
  await inStores('readwrite', ({ recent }) => answerOf(recent.put(new Date().toISOString(), sheet)));
};

export const openedTimes = (): Promise<OpenedTimes> => inStores('readonly', async ({ recent }) => {
  const sheets = await answerOf(recent.getAllKeys());
  const times = await answerOf<unknown[]>(recent.getAll());
  return new Map(sheets.map((sheet, index) => [sheet as string, times[index] as string]));
});

/** One that was never opened here comes after the others, the last changed first. */
export const lastOpenedFirst = (sheets: readonly StoredObject[], times: OpenedTimes): readonly StoredObject[] => {
  const timeOf = ({ id }: StoredObject): number => Date.parse(times.get(id) ?? '') || 0;
  return sheets.toSorted((one, other) => timeOf(other) - timeOf(one) || lastChangedFirst(one, other));
};
