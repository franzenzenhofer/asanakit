import type { StyleId } from '../engine/render.js';
import { chosen } from './chosen.js';
import { answerFrom, type Answer } from './follow.js';
import { keepSettings } from './settings.js';

/** The same choice as in Settings, made beside a figure. Only a whole record can be stored, so there must be one already. */
export const chooseStyle = async (style: StyleId): Promise<Answer<void>> => {
  const now = chosen.value;
  if (now === undefined || !('settings' in now)) throw new Error('A style is chosen beside a figure only when the settings are known');
  return answerFrom(() => keepSettings({ ...now.settings, style }));
};
