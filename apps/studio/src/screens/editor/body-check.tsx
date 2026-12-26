import type { JSX } from 'preact';
import { withBody } from '../../engine/body-check.js';
import { MessagePlace, type Message } from '../../ui/message.js';
import type { PanelProps } from './panel.js';
import { useBodyCheck, type BodyCheck as Check } from './use-body-check.js';

const NOT_LOADED = 'The body check could not be loaded. Check the connection and try again.';

const messageOf = ({ finding, at, count, fixes, canFix, showNext, hasFailed, retry }: Check, session: PanelProps['session']): Message | undefined => {
  if (hasFailed) return { text: NOT_LOADED, tone: 'error', actions: [{ label: 'Retry', run: retry }] };
  if (finding === undefined) return undefined;
  const commands = fixes.map(({ label, body }) => ({ label, busy: !canFix, run: (): void => session.change((asana) => withBody(asana, body)) }));
  const next = count > 1 ? [{ id: 'next', label: `Next (${at + 1} of ${count})`, run: showNext }] : [];
  return { text: finding.words, tone: 'warning', actions: [...commands, ...next] };
};

/**
 * One line, only when a body cannot do what the figure shows or the figure does not do what the asana says, and what one tap can do
 * about it. It stops nothing: a teacher may want just that.
 */
export const BodyCheck = ({ session, state: { document } }: Pick<PanelProps, 'session' | 'state'>): JSX.Element =>
  <MessagePlace message={messageOf(useBodyCheck(document, session.base), session)} />;
