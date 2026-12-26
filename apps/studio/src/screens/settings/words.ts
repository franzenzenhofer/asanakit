/** What Studio says about the settings, here and on Import. */
import { INITIAL_SETTINGS, SIDE_CHOICES, PAPER_CHOICES, styleName, type RefusedSetting, type Settings } from '../../engine/settings.js';

const labelOf = <Value extends string>(choices: readonly { readonly value: Value; readonly label: string }[], chosen: Value): string =>
  choices.filter(({ value }) => value === chosen).map(({ label }) => label).join('');

const sheetWords = ({ paper, startSide }: Omit<Settings, 'style'>): string =>
  `${labelOf(PAPER_CHOICES, paper)} and the ${labelOf(SIDE_CHOICES, startSide).toLowerCase()} side first`;

export const settingsWords = ({ style, ...sheet }: Settings): string => `figure style ${styleName(style)}, and for new sheets ${sheetWords(sheet)}`;

export const whyRefusedWords = ({ field, received }: RefusedSetting): string =>
  (field === 'style' && typeof received === 'string' ? `this Studio has no figure style '${received}'` : `this Studio does not know the value of '${field}' in them`);

export const refusedSettingsWords = (refused: RefusedSetting): string =>
  `Your settings cannot be used, because ${whyRefusedWords(refused)}. Until you choose again, everything is as on a new device: ${settingsWords(INITIAL_SETTINGS)}.`;
