import type { ComponentChildren, JSX } from 'preact';
import type { Message } from '../../ui/message.js';
import { WorkMessages } from '../work/work-messages.js';
import type { Deed } from './use-sections.js';
import type { OpenWork } from './workbench.js';

interface BuilderBarProps {
  readonly work: OpenWork;
  readonly deed: Deed | undefined;
  readonly seenMove: unknown;
  readonly onSeenMove: () => void;
  readonly children?: ComponentChildren;
}

/** Only as long as the sheet is what the deed made of it. */
const messageOf = ({ bench: { session }, state: { document } }: OpenWork, deed: Deed | undefined): Message | undefined =>
  (deed?.document === document ? { text: deed.text, tone: 'done', actions: [{ label: 'Undo', run: () => session.undo() }] } : undefined);

/** Always in view at the end of the list: what there is to say about the sheet, and the command that adds to it. */
export const BuilderBar = ({ work, deed, children, ...move }: BuilderBarProps): JSX.Element => (
  <div class="builder-bar">
    <WorkMessages session={work.bench.session} state={work.state} deed={messageOf(work, deed)} {...move} />
    {children}
  </div>
);
