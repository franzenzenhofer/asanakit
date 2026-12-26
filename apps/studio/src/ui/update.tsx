import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { saveOpenWork } from '../store/open-work.js';
import { MessagePlace, type Message } from './message.js';
import { useNewVersion } from './use-new-version.js';

const NOT_STORED = 'Studio could not store your last change, so it did not reload. Keep this page open and retry.';

/** Says that a new version is ready. Nothing but the button reloads, and only when all work is stored. */
export const Update = (): JSX.Element => {
  const newer = useNewVersion();
  const [dismissed, setDismissed] = useState<ServiceWorker>();
  const [isRefused, setIsRefused] = useState(false);

  const reload = async (): Promise<void> => {
    const isStored = await saveOpenWork().catch(() => false);
    setIsRefused(!isStored);
    if (!isStored) return;
    // What is typed from here on would be lost.
    document.body.inert = true;
    location.reload();
  };
  const run = (): void => void reload();

  const ready: Message = isRefused
    ? { text: NOT_STORED, tone: 'error', actions: [{ label: 'Retry', run }] }
    : { text: 'New version ready', tone: 'decision', actions: [{ label: 'Reload', run }] };

  const dismiss = (): void => {
    setIsRefused(false);
    setDismissed(newer);
  };

  return (
    <div class="update">
      <MessagePlace message={newer === dismissed ? undefined : ready} onDismiss={dismiss} />
    </div>
  );
};
