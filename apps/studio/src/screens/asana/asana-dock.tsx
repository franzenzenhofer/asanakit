import type { JSX } from 'preact';
import { goTo } from '../../router.js';
import { Dock } from '../../ui/dock.js';
import { MessagePlace } from '../../ui/message.js';
import { SideButton } from '../../ui/round-button.js';
import { SaveRound } from '../save/save-round.js';
import type { Saving } from '../save/use-saving.js';
import { edit } from '../work/way.js';

interface AsanaDockProps {
  readonly id: string;
  readonly saving: Saving;
  readonly isUnfinished: boolean;
}

/** Every asana can be changed, saved and handed on. How the last Save ended stands above it, so it is in view with its Undo. */
export const AsanaDock = ({ id, saving, isUnfinished }: AsanaDockProps): JSX.Element => (
  <Dock above={<MessagePlace message={saving.message} />}>
    <SideButton icon="edit" word={isUnfinished ? 'Continue' : 'Edit'} onClick={() => edit({ kind: 'pose', id })} />
    <SaveRound {...saving} />
    <SideButton icon="share" word="Share" onClick={() => goTo({ page: 'asana-share', id })} />
  </Dock>
);
