import type { JSX } from 'preact';
import { goTo } from '../../router.js';
import { MakeOwn } from '../sheet/sheet-head.js';
import { justMade } from '../sheet/use-make-own.js';
import type { OpenAsana } from './open-asana.js';

/** Opens the variation that was just made. */
export const openVariation = (id: string): void => {
  justMade.value = id;
  goTo({ page: 'asana', id });
};

/** What a teacher can do with the asana. Without a command there is no bar. */
export const AsanaCommands = ({ asana: { origin, source } }: { readonly asana: OpenAsana }): JSX.Element | null => {
  if (origin === 'made-here') return null;
  return <div class="asana-commands"><MakeOwn kind="pose" source={source} open={openVariation} /></div>;
};
