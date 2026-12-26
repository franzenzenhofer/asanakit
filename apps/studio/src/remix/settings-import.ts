import { readSettings, type RefusedSetting, type Settings } from '../engine/settings.js';

/** What Import does with the settings of a backup. `keep`: this device has others, and they stay. */
export type SettingsPlan = { readonly way: 'take' | 'keep'; readonly settings: Settings } | { readonly way: 'refuse'; readonly refused: RefusedSetting };

const isSame = (one: Settings, { style, paper, startSide }: Settings): boolean =>
  Object.entries({ style, paper, startSide }).every(([field, value]) => one[field as keyof Settings] === value);

/**
 * Both are records as they were found, and `undefined` when there is none. What somebody chose on this device is newer in
 * their mind than any file, so it is never replaced. Undefined: there is nothing to do and nothing to say.
 */
export const planSettings = (inFile: unknown, own: unknown): SettingsPlan | undefined => {
  if (inFile === undefined) return undefined;
  const reading = readSettings(inFile);
  if ('refused' in reading) return { way: 'refuse', refused: reading.refused };
  const here = own === undefined ? undefined : readSettings(own);
  if (here === undefined || 'refused' in here) return { way: 'take', ...reading };
  return isSame(reading.settings, here.settings) ? undefined : { way: 'keep', ...reading };
};
