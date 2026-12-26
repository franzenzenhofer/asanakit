import type { RefObject } from 'preact';
import { useMemo } from 'preact/hooks';
import type { StepPlace } from '../../engine/step-edits.js';
import { useSteady } from '../../ui/use-steady.js';
import type { RowPlace } from '../../ui/reorder.js';
import { useReorder, type Reorder } from '../../ui/use-reorder.js';
import type { BuilderRoute } from './builder-route.js';
import type { ListCommands } from './section-list.js';
import { useDeeds, type Deed } from './use-deeds.js';
import { useInserting } from './use-inserting.js';
import { useOpening, type Opened } from './use-opening.js';
import { useOnlyHere, type OnlyHere } from './use-only-here.js';
import { useSections } from './use-sections.js';
import { useSelection, type Selection } from './use-selection.js';
import { useSteps } from './use-steps.js';
import { useSwapping } from './use-swapping.js';
import type { OpenWork } from './workbench.js';

export interface UsedList extends Pick<ReturnType<typeof useSteps>, 'said' | 'asked'>, Pick<ReturnType<typeof useSwapping>, 'swapping'> {
  readonly insert: ReturnType<typeof useInserting>;
  readonly open: Opened | undefined;
  readonly deed: Deed | undefined;
  readonly addNew: () => void;
  /** One object for as long as the sheet is open. */
  readonly commands: ListCommands;
  readonly selection: Selection;
  readonly reorder: Reorder;
  readonly onlyHere: OnlyHere;
}

/** The way to the editor for the asana of a step, and back. */
export interface AsanaPage {
  /** The step whose asana was changed just now. */
  readonly backAt: StepPlace | undefined;
  readonly open: (place: StepPlace) => void;
}

export interface ListProps {
  readonly work: OpenWork;
  readonly route: BuilderRoute;
  /** Its place on the page. */
  readonly place: RefObject<HTMLDivElement>;
  readonly asanaPage: AsanaPage;
}

/** Each section is a list of its own. */
const stepAtRow = ({ list, index }: RowPlace): StepPlace => ({ section: list, step: index });

/** Everything that can be done in the list of sections and steps. `list` is its place on the page. */
export const useList = ({ work, route, place: list, asanaPage }: ListProps): UsedList => {
  const { bench, state: { document } } = work;
  const { session } = bench;
  const { backAt } = asanaPage;
  const opening = useOpening(document, backAt && { ...backAt, startsAt: 'change' });
  const deeds = useDeeds(session);
  const selection = useSelection(document);
  const { addNew, onRemoveSection } = useSections({ bench, opening, deeds, list });
  const { commands: steps, move, said, asked } = useSteps({ work, opening, selection, deeds, list });
  const { onSwap, swapping } = useSwapping({ work, opening, deeds });
  const { onOnlyHere, onlyHere } = useOnlyHere(document);
  const onChangeAsana = useSteady(asanaPage.open);
  const insert = useInserting({ work, route, opening, deeds, list });
  const commands = useMemo(
    () => ({ session, onToggle: opening.toggleSection, onRemoveSection, onToggleStep: opening.toggleStep, onPick: selection.toggle, onSwap, onChangeAsana, onOnlyHere, ...steps }),
    [session],
  );
  const reorder = useReorder({
    place: list,
    source: () => session.state.document,
    picked: selection.picked?.map(({ section, step }) => ({ list: section, index: step })),
    onLift: opening.shut,
    onDrop: (rows, to) => move(rows.map(stepAtRow), stepAtRow(to)),
    cover: () => list.current?.closest('.builder')?.querySelector('.builder-bar'),
  });
  const select = { ...selection, start: (): void => { opening.shut(); selection.start(); } };
  return { open: opening.open, deed: deeds.deed, addNew, commands, selection: select, reorder, said, asked, swapping, onlyHere, insert };
};
