import type { ComponentChildren, JSX, RefObject } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { stepCount } from '../../engine/step-count.js';
import type { StepPlace } from '../../engine/step-edits.js';
import { goTo, replaceRoute } from '../../router.js';
import { Button } from '../../ui/button.js';
import { Skip } from '../../ui/skip.js';
import { useWide } from '../../ui/use-wide.js';
import { useCloseDialog } from '../use-close-dialog.js';
import { Unopened } from '../work/unopened.js';
import { useOpenWork } from '../work/use-work.js';
import { AsanaPicker } from './asana-picker.js';
import { BuilderBar } from './builder-bar.js';
import { BuilderHead } from './builder-head.js';
import type { BuilderRoute } from './builder-route.js';
import { BuilderShare } from './builder-share.js';
import { InsertDialog } from './insert.js';
import { LivePages } from './live-pages.js';
import { OnlyHereDialog } from './only-here-dialog.js';
import { sheetDesk } from './open-sheet.js';
import { PickerDialog } from './picker-dialog.js';
import { SectionChoice } from './section-choice.js';
import { SectionList } from './section-list.js';
import { SelectLine } from './select-line.js';
import { StepAsanaEditor } from './step-asana.js';
import { SwapDialog } from './swap.js';
import { StepsCommands } from './steps-commands.js';
import { TargetSelect } from './target-select.js';
import { useAdding, type Adding } from './use-adding.js';
import { useList, type ListProps as PlacedList, type UsedList } from './use-list.js';
import { INSERT_TITLES } from './words.js';
import type { OpenWork } from './workbench.js';

interface PanesProps {
  readonly work: OpenWork;
  readonly adding: Adding;
  /** The sections with their steps. */
  readonly place: RefObject<HTMLDivElement>;
  readonly children: ComponentChildren;
}

/** On a laptop the Library, the list and the page stand side by side, and each scrolls by itself. */
const Panes = ({ work: { bench }, adding, place, children }: PanesProps): JSX.Element => {
  const library = useRef<HTMLHeadingElement>(null);
  // Drawn again only when it changes itself, and not with each letter of a name.
  const picker = useMemo(() => <AsanaPicker purpose="add" place="sample" onPick={adding.add} />, [adding.add]);
  return (
    <div class="builder-panes">
      <section class="builder-library" aria-labelledby="builder-library">
        <Skip label="Go to the steps" to={place} />
        <h2 ref={library} id="builder-library" tabIndex={-1}>Library</h2>
        <TargetSelect sections={bench.look().sections} adding={adding} />
        {picker}
        <p class="visually-hidden" role="status">{adding.said}</p>
      </section>
      <div class="builder-list">
        <Skip label="Go to the Library" to={library} />
        {children}
      </div>
      <LivePages draft={bench.look()} />
    </div>
  );
};

interface PickerPage {
  readonly isOpen: boolean;
  readonly open: () => void;
  readonly close: () => void;
}

/** Undefined until the asanas of the sheet are looked up again: it may have been changed in the editor for one of them a moment ago. */
const useReadWork = (work: OpenWork | undefined): OpenWork | undefined => {
  const [isRead, setRead] = useState(false);
  useEffect(() => void work?.bench.learn().then(() => setRead(true)), [work?.bench]);
  return isRead ? work : undefined;
};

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
  /** The step whose asana was changed just now. */
  readonly backAt: StepPlace | undefined;
  readonly isWide: boolean;
}

interface ListProps extends PlacedList, Pick<BodyProps, 'isWide'> {
  /** Opens the picker of a phone. */
  readonly onAdd: () => void;
}

type Ask = UsedList['insert']['ask'];

const InsertButton = ({ ask }: { readonly ask: Ask }): JSX.Element => <Button onClick={() => ask('insert')}>{INSERT_TITLES.insert}</Button>;

interface ListEndProps extends Pick<BodyProps, 'isWide'> {
  /** Whether the sheet has no step yet. */
  readonly isEmpty: boolean;
  readonly onNew: () => void;
  readonly ask: Ask;
}

/** Below the last section. On a phone the way to another sheet stands in the bar, beside Add asanas. */
const ListEnd = ({ isWide, isEmpty, onNew, ask }: ListEndProps): JSX.Element => {
  const kind = isWide ? 'secondary' : 'link';
  return (
    <div class="list-commands">
      <Button kind={kind} onClick={onNew}>New section</Button>
      {isWide && <InsertButton ask={ask} />}
      {isEmpty && <Button kind={kind} onClick={() => ask('start')}>{INSERT_TITLES.start}</Button>}
    </div>
  );
};

/** The sections with their steps, and the bar at the end, which has the commands for the steps while somebody selects some. */
const List = ({ isWide, onAdd, ...list }: ListProps): JSX.Element => {
  const { work, place } = list;
  const { open, deed, addNew, commands, selection, reorder, said, asked, swapping, onlyHere, insert: { ask, inserting } } = useList(list);
  const [seenMove, setSeenMove] = useState<unknown>();
  const { picked } = selection;
  const { bench, state } = work;
  const { sections } = bench.look();
  return (
    <>
      <div class="builder-scroll">
        <SelectLine sheet={state.document} selection={selection} />
        <SectionList sections={sections} open={open} picked={picked} onlyHere={onlyHere.ids} place={place} reorder={reorder} commands={commands} />
        <p class="visually-hidden" role="status">{said}</p>
        <ListEnd isWide={isWide} isEmpty={stepCount(state.document) === 0} onNew={addNew} ask={ask} />
      </div>
      <BuilderBar work={work} deed={deed} seenMove={seenMove} onSeenMove={() => setSeenMove(state.moved)}>
        {picked === undefined
          ? !isWide && <div class="bar-commands"><Button kind="primary" onClick={onAdd}>Add asanas</Button><InsertButton ask={ask} /></div>
          : <StepsCommands sheet={state.document} places={picked} {...commands} />}
      </BuilderBar>
      {asked && <SectionChoice sections={sections} {...asked} />}
      {swapping && <SwapDialog {...swapping} />}
      {onlyHere.asked && <OnlyHereDialog work={work} place={onlyHere.asked} onClose={onlyHere.onClose} />}
      {inserting && <InsertDialog {...inserting} />}
    </>
  );
};

const Body = ({ work, route, backAt, isWide }: BodyProps): JSX.Element => {
  const place = useRef<HTMLDivElement>(null);
  const adding = useAdding(work, place);
  const picker = usePickerPage(route);
  const asanaPage = { backAt, open: ({ section, step }: StepPlace): void => goTo({ page: 'sheet-asana', id: route.id, section, step }) };
  const list = <List work={work} route={route} place={place} asanaPage={asanaPage} isWide={isWide} onAdd={picker.open} />;
  if (isWide) return <Panes work={work} adding={adding} place={place}>{list}</Panes>;
  return (
    <>
      {list}
      {picker.isOpen && <PickerDialog work={work} adding={adding} onClose={picker.close} />}
    </>
  );
};

interface BuilderPageProps extends Omit<BodyProps, 'work'> {
  readonly title: string;
  /** Undefined until the sheet is open. */
  readonly work: OpenWork | undefined;
  /** Why the sheet cannot be opened. */
  readonly children: ComponentChildren;
}

const BuilderPage = ({ title, work, children, ...body }: BuilderPageProps): JSX.Element => {
  const { route, isWide } = body;
  const read = useReadWork(work);
  return (
    <div class="builder">
      <BuilderHead title={title} work={work} id={route.id} isWide={isWide} />
      {children}
      {read && <Body work={read} {...body} />}
      {work && <BuilderShare {...route} />}
    </div>
  );
};

/** Makes and changes a sheet of the teacher. One of the Library, or one that was received, stays as it is: the first change makes a copy. */
export const SheetBuilder = ({ route }: { readonly route: BuilderRoute }): JSX.Element => {
  const { answer, retry, open, title } = useOpenWork(route, sheetDesk);
  const isWide = useWide();
  const work = open && { bench: open.work, state: open.state };
  const isAsana = route.page === 'sheet-asana';
  const leaveAsana = useCloseDialog({ isOpen: isAsana, parent: { page: 'sheet-builder', id: route.id } });
  const backAt = useRef<StepPlace>();
  if (isAsana) backAt.current = { section: route.section, step: route.step };
  const closed = answer && <Unopened kind="sheet" answer={answer} onRetry={retry} />;
  if (isAsana) {
    return <StepAsanaEditor key={`${route.section}-${route.step}`} route={route} work={work} isWide={isWide} onLeave={leaveAsana}>{closed}</StepAsanaEditor>;
  }
  return <BuilderPage title={title} work={work} route={route} backAt={backAt.current} isWide={isWide}>{closed}</BuilderPage>;
};
