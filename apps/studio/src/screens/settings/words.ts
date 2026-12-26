/** What Studio says about the settings, here and on Import. */
import { SIDE_CHOICES, PAPER_CHOICES, styleName, type RefusedSetting, type Settings } from '../../engine/settings.js';
import type { StoreFault } from '../../store/faults.js';

const labelOf = <Value extends string>(choices: readonly { readonly value: Value; readonly label: string }[], chosen: Value): string =>
  choices.filter(({ value }) => value === chosen).map(({ label }) => label).join('');

const sheetWords = ({ paper, startSide }: Omit<Settings, 'style'>): string =>
  `${labelOf(PAPER_CHOICES, paper)} and the ${labelOf(SIDE_CHOICES, startSide).toLowerCase()} side first`;

export const settingsWords = ({ style, ...sheet }: Settings): string => `figure style ${styleName(style)}, and for new sheets ${sheetWords(sheet)}`;

export const whyRefusedWords = ({ field, received }: RefusedSetting): string =>
  (field === 'style' && typeof received === 'string' ? `this Studio has no figure style '${received}'` : `this Studio does not know the value of '${field}' in them`);

/** What there is without settings. */
const MEANWHILE = 'asanas are drawn only in sheets, and there is no new sheet.';

export const refusedSettingsWords = (refused: RefusedSetting): string =>
  `Your settings cannot be used, because ${whyRefusedWords(refused)}. Until you choose again, ${MEANWHILE}`;

export const unreadSettingsWords = (fault: StoreFault): string =>
  `Studio could not read your settings. Until it can, ${MEANWHILE}${fault.code === 'storage-failed' ? ` The browser says: ${fault.reason}` : ''}`;

const FIELD_WORDS: Readonly<Record<keyof Settings, string>> = { style: 'the figure style', paper: 'the paper size', startSide: 'the start side' };

/** `picked` is what is chosen already. */
export const stillToChooseWords = (picked: Partial<Settings>): string => {
  const missing = Object.entries(FIELD_WORDS).filter(([field]) => !Object.hasOwn(picked, field)).map(([, words]) => words);
  const isAll = missing.length === Object.keys(FIELD_WORDS).length;
  return `Choose ${[missing.slice(0, -1).join(', '), ...missing.slice(-1)].filter((words) => words !== '').join(' and ')}${isAll ? '' : ', too'}. Then your settings are stored.`;
};
