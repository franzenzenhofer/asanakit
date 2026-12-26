/** The settings of this device. */
import { chosenFrom, type Settings } from '../engine/settings.js';
import { answerOf, inStores } from './db.js';
import { tellNews } from './news.js';

/** There is one record, under this key. It is not there before somebody has chosen something. */
const CHOSEN = 'chosen';

/** As it is stored, for whoever reads it or puts it into a backup. */
export const settingsRecord = (): Promise<unknown> => inStores('readonly', ({ settings }) => answerOf<unknown>(settings.get(CHOSEN)));

export const currentSettings = async (): Promise<Settings> => chosenFrom(await settingsRecord()).settings;

export const keepSettings = async (chosen: Settings): Promise<void> => {
  await inStores('readwrite', ({ settings }) => answerOf(settings.put(chosen, CHOSEN)));
  tellNews();
};
