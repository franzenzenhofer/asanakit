import type { JSX } from 'preact';
import { goTo, type Route } from '../../router.js';
import { chosen } from '../../store/chosen.js';
import { MessagePlace } from '../../ui/message.js';
import { refusedSettingsWords } from './words.js';

/** On every page, because every page draws figures: nobody finds them changed without a word. */
export const SettingsTrouble = ({ route: { page } }: { readonly route: Route }): JSX.Element => {
  const refused = chosen.value?.refused;
  const actions = page === 'settings' ? [] : [{ label: 'Open Settings', run: (): void => goTo({ page: 'settings' }) }];
  return <div class="settings-trouble"><MessagePlace message={refused && { text: refusedSettingsWords(refused), tone: 'error', actions }} /></div>;
};
