import type { JSX } from 'preact';
import { goTo, type Route } from '../../router.js';
import { chosen, retrySettings, type Chosen } from '../../store/chosen.js';
import { MessagePlace, type Message } from '../../ui/message.js';
import { refusedSettingsWords, unreadSettingsWords } from './words.js';

const troubleWith = (now: Chosen, page: Route['page']): Message | undefined => {
  if ('settings' in now) return undefined;
  if (!('refused' in now)) return { text: unreadSettingsWords(now.fault), tone: 'error', actions: [{ label: 'Retry', run: retrySettings }] };
  const actions = page === 'settings' ? [] : [{ label: 'Open Settings', run: (): void => goTo({ page: 'settings' }) }];
  return { text: refusedSettingsWords(now.refused), tone: 'error', actions };
};

/** On every page, because without settings there are figures missing on every page. */
export const SettingsTrouble = ({ route: { page } }: { readonly route: Route }): JSX.Element =>
  <div class="settings-trouble"><MessagePlace message={chosen.value && troubleWith(chosen.value, page)} /></div>;
