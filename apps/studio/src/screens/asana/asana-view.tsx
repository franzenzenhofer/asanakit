import type { JSX } from 'preact';
import { useCallback, useEffect, useMemo } from 'preact/hooks';
import { variationsOf } from '../../engine/variations.js';
import { pageOf } from '../../router.js';
import { chosenStyle } from '../../store/chosen.js';
import type { ObjectStore } from '../../store/objects.js';
import type { StoredObject } from '../../store/record.js';
import { MessagePlace } from '../../ui/message.js';
import { nameWindow } from '../../ui/name-window.js';
import { relatedOf, useOwnAsanas } from '../library/own-asanas.js';
import { NewerNotice } from '../origin/newer-notice.js';
import { seriesBehind, useSaving } from '../save/use-saving.js';
import { NotHere, NotOpened } from '../sheet/not-opened.js';
import { useStored } from '../use-stored.js';
import { AsanaDialog, type AsanaRoute } from './asana-dialog.js';
import { AsanaDock } from './asana-dock.js';
import { AsanaFigure } from './asana-figure.js';
import { AsanaHead } from './asana-head.js';
import { AsanaLooks } from './asana-looks.js';
import { AsanaMore } from './asana-more.js';
import { AsanaCue, AsanaReading } from './asana-words.js';
import { inStyle, openAsana, type OpenAsana } from './open-asana.js';
import { useViews, type Viewing } from './use-views.js';
import { Variations } from './variations.js';
import { use3d } from './view-3d.js';
import { isMuscled } from './views.js';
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

/** Whether it was changed on this device and the change is not saved yet. */
const useHasDraft = (id: string): boolean => {
  const { answer } = useStored(useCallback((store: ObjectStore) => store.draft(id), [id]));
  return answer !== undefined && 'value' in answer && answer.value !== undefined;
};

interface PartsProps {
  readonly id: string;
  readonly asana: OpenAsana;
  readonly viewing: Viewing;
}

/** The figure with the ways to look at it, and below them everything else there is to know. */
const Parts = ({ id, asana, viewing }: PartsProps): JSX.Element | null => {
  const in3d = use3d();
  const { asanas, isClosed, retry } = useOwnAsanas();
  const { sided, seen, views, setLook } = viewing;
  if (sided === undefined || seen === undefined) return null;
  return (
    <>
      <AsanaFigure seen={seen} setLook={setLook} in3d={in3d} />
      <div>
        <AsanaLooks {...viewing} view={sided} in3d={in3d} />
        <AsanaCue pose={sided.pose} isMuscled={isMuscled(seen)} in3d={in3d} />
      </div>
      <div class="asana-below">
        <AsanaReading pose={sided.pose} />
        <Variations asanas={variationsOf(id, relatedOf(asanas))} />
        {isClosed && <MessagePlace message={{ text: OWN_CLOSED, tone: 'error', actions: [{ label: 'Retry', run: retry }] }} />}
        <AsanaMore id={id} view={sided} source={asana.source} views={views} setLook={setLook} />
      </div>
    </>
  );
};

/** One asana to look at: a bundled one, one of the teacher, or one that was received. */
export const AsanaView = ({ route }: { readonly route: AsanaRoute }): JSX.Element => {
  const { page, id } = route;
  const { answer, retry } = useStored(useCallback((store: ObjectStore) => store.read('pose', id), [id]));
  const asana = useShownAsana(id, answer);
  const viewing = useViews(asana?.view);
  const isUnfinished = useHasDraft(id);
  const saving = useSaving({ id, series: useMemo(seriesBehind, [id]), list: { page: 'asana-save', id } });
  const title = asana?.view.pose.name ?? pageOf({ page: 'asana', id }).title;
  useEffect(() => nameWindow(page === 'asana' ? title : `${pageOf(route).title} ${title}`), [title, page]);
  return (
    <div class="asana">
      <div>
        <AsanaHead id={id} title={title} asana={asana} isUnfinished={isUnfinished} />
        <NewerNotice kind="pose" id={id} />
      </div>
      {asana !== undefined && <Parts id={id} asana={asana} viewing={viewing} />}
      {asana === undefined && answer !== undefined && <Closed answer={answer} onRetry={retry} />}
      {asana !== undefined && <AsanaDock id={id} saving={saving} isUnfinished={isUnfinished} />}
      {asana !== undefined && <AsanaDialog route={route} asana={asana} seen={viewing.seen ?? asana.view} saving={saving} />}
    </div>
  );
};
