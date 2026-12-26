import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { goTo, pageOf, replaceRoute, type KnownRoute } from '../../router.js';
import { Button } from '../../ui/button.js';
import { nameWindow } from '../../ui/name-window.js';
import { useWide } from '../../ui/use-wide.js';
import { NotHere, NotOpened } from '../sheet/not-opened.js';
import { AsanaPicker } from './asana-picker.js';
import { BuilderBar } from './builder-bar.js';
import { BuilderHead, type OpenWork } from './builder-head.js';
import { LivePages } from './live-pages.js';
import { PickerDialog } from './picker-dialog.js';
import { SectionList } from './section-list.js';
import { TargetSelect } from './target-select.js';
import { useAdding, type Adding } from './use-adding.js';
import { useSections } from './use-sections.js';
import { useSession, useWorkbench } from './use-workbench.js';
import type { Workbench } from './workbench.js';

type OpenedAnswer = NonNullable<ReturnType<typeof useWorkbench>['answer']>;

type BuilderRoute = Extract<KnownRoute, { readonly page: 'sheet-builder' | 'sheet-add' }>;

interface PanesProps {
  readonly work: OpenWork;
  readonly adding: Adding;
  readonly children: ComponentChildren;
}

/** On a laptop the Library, the list and the page stand side by side, and each scrolls by itself. */
const Panes = ({ work: { bench }, adding, children }: PanesProps): JSX.Element => {
  // Drawn again only when it changes itself, and not with each letter of a name.
  const picker = useMemo(() => <AsanaPicker place="sample" onPick={adding.add} />, [adding.add]);
  return (
    <div class="builder-panes">
      <section class="builder-library" aria-labelledby="builder-library">
        <h2 id="builder-library">Library</h2>
        <TargetSelect sections={bench.look().sections} adding={adding} />
        {picker}
        <p class="visually-hidden" role="status">{adding.said}</p>
      </section>
      <div class="builder-list">{children}</div>
      <LivePages draft={bench.look()} />
    </div>
  );
};

const Unopened = ({ answer, onRetry }: { readonly answer: OpenedAnswer; readonly onRetry: () => void }): JSX.Element | null => {
  if ('fault' in answer) return <NotOpened fault={answer.fault} onRetry={onRetry} />;
  return answer.value === undefined ? <NotHere kind="sheet" /> : null;
};

interface PickerPage {
  readonly isOpen: boolean;
  readonly open: () => void;
  readonly close: () => void;
}

/** The address that opens the picker of a phone, so that Back closes it. */
const usePickerPage = ({ page, id }: BuilderRoute): PickerPage => {
  const wasOpened = useRef(false);
  return {
    isOpen: page === 'sheet-add',
    open: (): void => {
      wasOpened.current = true;
      goTo({ page: 'sheet-add', id });
    },
    close: (): void => {
      // An address that was opened as it is has something else behind it, or nothing.
      if (wasOpened.current) history.back();
      else replaceRoute({ page: 'sheet-builder', id });
    },
  };
};

interface BodyProps {
  readonly work: OpenWork;
  readonly route: BuilderRoute;
  readonly isWide: boolean;
}

const Body = ({ work, route, isWide }: BodyProps): JSX.Element => {
  const place = useRef<HTMLDivElement>(null);
  const { open, removal, toggle, addNew, remove } = useSections(work, place);
  const adding = useAdding(work, place);
  const picker = usePickerPage(route);
  const [seenMove, setSeenMove] = useState<unknown>();
  const { bench, state } = work;
  const list = (
    <>
      <div class="builder-scroll">
        <SectionList sections={bench.look().sections} session={bench.session} open={open} place={place} onToggle={toggle} onRemove={remove} />
        <Button kind={isWide ? 'secondary' : 'link'} onClick={addNew}>New section</Button>
      </div>
      <BuilderBar work={work} removal={removal} seenMove={seenMove} onSeenMove={() => setSeenMove(state.moved)}>
        {!isWide && <Button kind="primary" onClick={picker.open}>Add asanas</Button>}
      </BuilderBar>
    </>
  );
  if (isWide) return <Panes work={work} adding={adding}>{list}</Panes>;
  return (
    <>
      {list}
      {picker.isOpen && <PickerDialog work={work} adding={adding} onClose={picker.close} />}
    </>
  );
};

/** Names the window after the sheet, and keeps the address with it when the work goes on under another id. */
const useAddress = (route: BuilderRoute, work: OpenWork | undefined, holds: (bench: Workbench) => boolean): void => {
  const name = work?.state.document.name;
  const page = pageOf(route).title;
  const storedAs = work?.state.stored?.id;
  // Every change of the route names the window after its page first, so this follows the route and not only the names.
  useEffect(() => nameWindow(name === undefined ? page : `${name}, ${page.toLowerCase()}`), [name, route]);
  useEffect(() => {
    if (work === undefined || !holds(work.bench)) return;
    if (storedAs !== undefined && storedAs !== route.id) replaceRoute({ page: route.page, id: storedAs });
  }, [storedAs, route]);
};

/** Makes and changes a sheet of the teacher. One of the Library, or one that was received, stays as it is: the first change makes a copy. */
export const SheetBuilder = ({ route }: { readonly route: BuilderRoute }): JSX.Element => {
  const { answer, retry, holds } = useWorkbench(route.id);
  const isWide = useWide();
  const bench = answer && 'value' in answer ? answer.value : undefined;
  const state = useSession(bench?.session);
  const work = bench && state && { bench, state };
  useAddress(route, work, holds);
  return (
    <div class="builder">
      <BuilderHead title={state?.document.name ?? pageOf(route).title} work={work} id={route.id} isWide={isWide} />
      {answer && <Unopened answer={answer} onRetry={retry} />}
      {work && <Body work={work} route={route} isWide={isWide} />}
    </div>
  );
};
