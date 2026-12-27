import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { formatRoute, goTo, type KnownRoute } from '../router.js';
import { saveOpenWork } from '../store/open-work.js';
import { someUnfinished, type Unfinished } from '../store/unfinished.js';
import { MessagePlace, type Message } from './message.js';
import { useNewVersion } from './use-new-version.js';

const NOT_STORED = 'Studio could not store your last change, so it did not reload. Keep this page open and retry.';

/** Which text keeps the page from being loaded again, with the way to it. Whoever is there already needs no way. */
const unfinishedMessage = ({ at: { kind, id }, draft: { name } }: Unfinished, retry: Message['actions'][number]): Message => {
  const way: KnownRoute = { page: kind === 'sheet' ? 'sheet-builder' : 'asana-editor', id };
  const open = { label: kind === 'sheet' ? 'Open the sheet' : 'Open the asana', run: (): void => goTo(way) };
  return {
    text: `The text of '${name}' is not valid yet and only this page has it, so Studio did not reload. Finish it under Precise, or give it up there.`,
    tone: 'error', actions: location.hash === formatRoute(way) ? [retry] : [open, retry],
  };
};

/** Says that a new version is ready. Nothing but the button reloads, and only when all work is stored. */
export const Update = (): JSX.Element => {
  const newer = useNewVersion();
  const [dismissed, setDismissed] = useState<ServiceWorker>();
  const [refusal, setRefusal] = useState<'not-stored' | Unfinished>();

  const reload = async (): Promise<void> => {
    const isStored = await saveOpenWork().catch(() => false);
    const refused = isStored ? someUnfinished() : 'not-stored';
    setRefusal(refused);
    if (refused !== undefined) return;
    // What is typed from here on would be lost.
    document.body.inert = true;
    location.reload();
  };
  const run = (): void => void reload();

  const said = (): Message => {
    if (refusal === undefined) return { text: 'New version ready', tone: 'decision', actions: [{ label: 'Reload', run }] };
    const retry = { label: 'Retry', run };
    return refusal === 'not-stored' ? { text: NOT_STORED, tone: 'error', actions: [retry] } : unfinishedMessage(refusal, retry);
  };

  const dismiss = (): void => {
    setRefusal(undefined);
    setDismissed(newer);
  };

  return (
    <div class="update">
      <MessagePlace message={newer === dismissed ? undefined : said()} onDismiss={dismiss} />
    </div>
  );
};
