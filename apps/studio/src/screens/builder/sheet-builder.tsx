import type { ComponentChildren, JSX, RefObject } from 'preact';
import { useMemo, useRef, useState } from 'preact/hooks';
import { goTo, replaceRoute } from '../../router.js';
import { Button } from '../../ui/button.js';
import { useWide } from '../../ui/use-wide.js';
import { Unopened } from '../work/unopened.js';
import { useOpenWork } from '../work/use-work.js';
import { AsanaPicker } from './asana-picker.js';
import { BuilderBar } from './builder-bar.js';
import { BuilderHead } from './builder-head.js';
import type { BuilderRoute } from './builder-route.js';
import { BuilderShare } from './builder-share.js';
import { LivePages } from './live-pages.js';
import { sheetDesk } from './open-sheet.js';
import { PickerDialog } from './picker-dialog.js';
import { SectionChoice } from './section-choice.js';
import { SectionList } from './section-list.js';
import { SelectLine } from './select-line.js';
import { SwapDialog } from './swap.js';
import { StepsCommands } from './steps-commands.js';
import { TargetSelect } from './target-select.js';
import { useAdding, type Adding } from './use-adding.js';
import { useList } from './use-list.js';
import type { OpenWork } from './workbench.js';

interface PanesProps {
  readonly work: OpenWork;
  readonly adding: Adding;
  readonly children: ComponentChildren;
}

/** On a laptop the Library, the list and the page stand side by side, and each scrolls by itself. */
const Panes = ({ work: { bench }, adding, children }: PanesProps): JSX.Element => {
  // Drawn again only when it changes itself, and not with each letter of a name.
  const picker = useMemo(() => <AsanaPicker purpose="add" place="sample" onPick={adding.add} />, [adding.add]);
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

interface ListProps extends Omit<BodyProps, 'route'> {
  /** Its place on the page. */
  readonly place: RefObject<HTMLDivElement>;
  /** Opens the picker of a phone. */
  readonly onAdd: () => void;
}

/** The sections with their steps, and the bar at the end, which has the commands for the steps while somebody selects some. */
const List = ({ work, place, isWide, onAdd }: ListProps): JSX.Element => {
  const { open, deed, addNew, commands, selection, reorder, said, asked, swapping } = useList(work, place);
  const [seenMove, setSeenMove] = useState<unknown>();
  const { picked } = selection;
  const { bench, state } = work;
  const { sections } = bench.look();
  return (
    <>
      <div class="builder-scroll">
        <SelectLine sheet={state.document} selection={selection} />
        <SectionList sections={sections} open={open} picked={picked} place={place} reorder={reorder} commands={commands} />
        <p class="visually-hidden" role="status">{said}</p>
        <Button kind={isWide ? 'secondary' : 'link'} onClick={addNew}>New section</Button>
      </div>
      <BuilderBar work={work} deed={deed} seenMove={seenMove} onSeenMove={() => setSeenMove(state.moved)}>
        {picked === undefined
          ? !isWide && <Button kind="primary" onClick={onAdd}>Add asanas</Button>
          : <StepsCommands sheet={state.document} places={picked} {...commands} />}
      </BuilderBar>
      {asked && <SectionChoice sections={sections} {...asked} />}
      {swapping && <SwapDialog {...swapping} />}
    </>
  );
};

const Body = ({ work, route, isWide }: BodyProps): JSX.Element => {
  const place = useRef<HTMLDivElement>(null);
  const adding = useAdding(work, place);
  const picker = usePickerPage(route);
  const list = <List work={work} place={place} isWide={isWide} onAdd={picker.open} />;
  if (isWide) return <Panes work={work} adding={adding}>{list}</Panes>;
  return (
    <>
      {list}
      {picker.isOpen && <PickerDialog work={work} adding={adding} onClose={picker.close} />}
    </>
  );
};

/** Makes and changes a sheet of the teacher. One of the Library, or one that was received, stays as it is: the first change makes a copy. */
export const SheetBuilder = ({ route }: { readonly route: BuilderRoute }): JSX.Element => {
  const { answer, retry, open, title } = useOpenWork(route, sheetDesk);
  const isWide = useWide();
  const work = open && { bench: open.work, state: open.state };
  return (
    <div class="builder">
      <BuilderHead title={title} work={work} id={route.id} isWide={isWide} />
      {answer && <Unopened kind="sheet" answer={answer} onRetry={retry} />}
      {work && <Body work={work} route={route} isWide={isWide} />}
      {work && <BuilderShare {...route} />}
    </div>
  );
};
