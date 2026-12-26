import type { JSX } from 'preact';
import { useCallback, useEffect, useMemo } from 'preact/hooks';
import { variationsOf } from '../../engine/variations.js';
import { formatRoute, pageOf } from '../../router.js';
import type { ObjectStore } from '../../store/objects.js';
import { MessagePlace } from '../../ui/message.js';
import { nameWindow } from '../../ui/name-window.js';
import { useWide } from '../../ui/use-wide.js';
import { useOwnAsanas } from '../library/own-asanas.js';
import { NotOpened } from '../sheet/not-opened.js';
import { useStored } from '../use-stored.js';
import { AsanaCommands } from './asana-commands.js';
import { AsanaHead } from './asana-head.js';
import { Reading, Stage } from './asana-parts.js';
import { openAsana } from './open-asana.js';
import { Variations } from './variations.js';
import { OWN_CLOSED } from './words.js';

const NotHere = (): JSX.Element => (
  <>
    <p>This asana is not on this device. If you deleted it, it may be in <a href={formatRoute({ page: 'deleted' })}>Recently deleted</a>.</p>
    <a class="page-link" href={formatRoute({ page: 'library' })}>Open the Library</a>
  </>
);

/** One asana to look at: a bundled one, one of the teacher, or one that was received. */
export const AsanaView = ({ id }: { readonly id: string }): JSX.Element => {
  const { answer, retry } = useStored(useCallback((store: ObjectStore) => store.read('pose', id), [id]));
  const { asanas, isClosed, retry: retryOwn } = useOwnAsanas();
  const own = asanas.map(({ object, pose, baseId }) => ({ id: object.id, baseId, view: { pose, hash: object.hash }, origin: object.origin }));
  const asana = useMemo(() => openAsana(id, answer), [id, answer]);
  const isWide = useWide();
  const commands = asana && <AsanaCommands asana={asana} />;
  const title = asana?.view.pose.name ?? pageOf({ page: 'asana', id }).title;
  useEffect(() => nameWindow(title), [title]);
  return (
    <div class="asana">
      <AsanaHead id={id} isWide={isWide} title={title} asana={asana} own={own} />
      {asana !== undefined && (
        <div class="asana-parts">
          <Stage asana={asana} />
          <Reading pose={asana.view.pose} />
          {isWide && commands}
          <Variations asanas={variationsOf(id, own)} />
        </div>
      )}
      {asana !== undefined && isClosed && <MessagePlace message={{ text: OWN_CLOSED, tone: 'error', actions: [{ label: 'Retry', run: retryOwn }] }} />}
      {!isWide && commands}
      {asana === undefined && answer !== undefined && ('fault' in answer ? <NotOpened fault={answer.fault} onRetry={retry} /> : <NotHere />)}
    </div>
  );
};
