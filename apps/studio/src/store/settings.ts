/** The settings of this device. */
import { chosenFrom, usableIn, type Settings } from '../engine/settings.js';
import { answerOf, inStores } from './db.js';
import { StoreError } from './faults.js';
import { tellNews } from './news.js';

/** There is one record, under this key. It is not there before somebody has chosen something. */
const CHOSEN = 'chosen';

/** As it is stored, for whoever reads it or puts it into a backup. */
export const settingsRecord = (): Promise<unknown> => inStores('readonly', ({ settings }) => answerOf<unknown>(settings.get(CHOSEN)));

/** For something new that is made with them. When they cannot be used, nothing is made. */
export const currentSettings = async (): Promise<Settings> => {
  const reading = chosenFrom(await settingsRecord());
  if ('refused' in reading) throw new StoreError({ code: 'settings-refused', refused: reading.refused });
  return reading.settings;
};

export const keepSettings = async (chosen: Settings): Promise<void> => {
  await inStores('readwrite', ({ settings }) => answerOf(settings.put(chosen, CHOSEN)));
  tellNews();
};

/**
 * For those of a backup. Whatever somebody has chosen on this device stays, also when that was a moment ago in another tab, so
 * looking and writing are one step. The answer says whether they were taken.
 */
export const takeSettings = async (offered: Settings): Promise<boolean> => {
  const isTaken = await inStores('readwrite', async ({ settings }) => {
    if (usableIn(await answerOf<unknown>(settings.get(CHOSEN))) !== undefined) return false;
    await answerOf(settings.put(offered, CHOSEN));
    return true;
  });
  if (isTaken) tellNews();
  return isTaken;
};
