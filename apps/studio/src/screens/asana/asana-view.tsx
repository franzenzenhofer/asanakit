import type { JSX } from 'preact';
import { useCallback, useEffect, useMemo, useState } from 'preact/hooks';
import type { Look } from '../../engine/angles.js';
import { variationsOf } from '../../engine/variations.js';
import { pageOf } from '../../router.js';
import { chosenStyle } from '../../store/chosen.js';
import type { ObjectStore } from '../../store/objects.js';
import type { StoredObject } from '../../store/record.js';
import { MessagePlace } from '../../ui/message.js';
import { nameWindow } from '../../ui/name-window.js';
import { useWide } from '../../ui/use-wide.js';
import { relatedOf, useOwnAsanas } from '../library/own-asanas.js';
import { NewerNotice } from '../origin/newer-notice.js';
import { seriesBehind, useSaving } from '../save/use-saving.js';
import { NotHere, NotOpened } from '../sheet/not-opened.js';
import { useStored } from '../use-stored.js';
import { AsanaCommands } from './asana-commands.js';
import { AsanaDialog, type AsanaRoute } from './asana-dialog.js';
import { AsanaHead } from './asana-head.js';
import { Stage, Words } from './asana-parts.js';
import { inStyle, openAsana, type OpenAsana } from './open-asana.js';
import { Variations } from './variations.js';
import { OWN_CLOSED } from './words.js';

interface ClosedProps {
  readonly answer: NonNullable<ReturnType<typeof useStored<StoredObject | undefined>>['answer']>;
  readonly onRetry: () => void;
}

/** Why there is nothing to see. */
const Closed = ({ answer, onRetry }: ClosedProps): JSX.Element =>
  ('fault' in answer ? <NotOpened fault={answer.fault} onRetry={onRetry} /> : <NotHere kind="pose" />);

/** In the style of the settings, which another tab may change. */
const useShownAsana = (id: string, answer: ReturnType<typeof useStored<StoredObject | undefined>>['answer']): OpenAsana | undefined => {
  const style = chosenStyle.value;
  return useMemo(() => inStyle(openAsana(id, answer), style), [id, answer, style]);
};

/** One asana to look at: a bundled one, one of the teacher, or one that was received. */
export const AsanaView = ({ route }: { readonly route: AsanaRoute }): JSX.Element => {
  const { page, id } = route;
  const { answer, retry } = useStored(useCallback((store: ObjectStore) => store.read('pose', id), [id]));
  const { asanas, isClosed, retry: retryOwn } = useOwnAsanas();
  const asana = useShownAsana(id, answer);
  const series = useMemo(seriesBehind, [id]);
  const [isWide, saving] = [useWide(), useSaving({ id, series, list: { page: 'asana-save', id } })];
  const [look, setLook] = useState<Look>({});
  const commands = asana && <AsanaCommands id={id} saving={saving} />;
  const title = asana?.view.pose.name ?? pageOf({ page: 'asana', id }).title;
  useEffect(() => nameWindow(page === 'asana' ? title : `${pageOf(route).title} ${title}`), [title, page]);
  return (
    <div class="asana">
      <AsanaHead id={id} isWide={isWide} title={title} asana={asana} />
      <NewerNotice kind="pose" id={id} />
      {asana !== undefined && (
        <div class="asana-parts">
          <Stage asana={asana} look={look} setLook={setLook} isWide={isWide} />
          <Words pose={asana.view.pose}>{isWide && commands}</Words>
          <Variations asanas={variationsOf(id, relatedOf(asanas))} />
        </div>
      )}
      {asana !== undefined && isClosed && <MessagePlace message={{ text: OWN_CLOSED, tone: 'error', actions: [{ label: 'Retry', run: retryOwn }] }} />}
      {!isWide && commands}
      {asana === undefined && answer !== undefined && <Closed answer={answer} onRetry={retry} />}
      {asana !== undefined && <AsanaDialog route={route} asana={asana} look={look} saving={saving} />}
    </div>
  );
};
