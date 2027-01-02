import { isGeneral } from '../../remix/general.js';
import { firstTicks, ticksAfter, type SaveList, type Ticks } from '../../remix/save-list.js';
import type { DraftSource } from '../../store/draft-record.js';
import { useKept } from '../../ui/use-kept.js';

interface Held {
  readonly list: SaveList;
  readonly ticks: Ticks;
}

interface NewSheet {
  readonly name: string;
  readonly isTicked: boolean;
}

export interface UsedTicks {
  readonly ticks: Ticks;
  readonly toggle: (key: string) => void;
  readonly fresh: NewSheet;
  /** A name ticks the new sheet, and no name takes the tick away. */
  readonly nameNew: (name: string) => void;
  readonly toggleNew: () => void;
  /** Call it when the list is closed, with or without a Save. */
  readonly forget: () => void;
}

const NONE: NewSheet = { name: '', isTicked: false };

/** General is ticked for whoever says nothing. Where the asana is in it already, the tick says so and stays. */
const byDefault = ({ sheets }: SaveList): readonly string[] =>
  sheets.filter(({ id }) => isGeneral({ kind: 'sheet', id })).flatMap(({ rows }) => rows.filter(({ does }) => does !== 'shows').map(({ key }) => key));

const without = (ticks: Ticks, keys: readonly string[]): Ticks => new Set([...ticks].filter((key) => !keys.includes(key)));

const generalAfter = ({ list, ticks }: Held, { isTicked }: NewSheet, at: DraftSource['at']): Ticks => {
  const general = byDefault(list);
  return isTicked ? without(ticks, general) : new Set([...ticks, ...[...firstTicks(list, at)].filter((key) => general.includes(key))]);
};

/** All that somebody has done in the list so far. */
interface Chosen {
  readonly held?: Held | undefined;
  readonly fresh: NewSheet;
  /** Whether the tick of General was set or taken by hand. */
  readonly isGeneralMeant: boolean;
}

const UNTOUCHED: Chosen = { fresh: NONE, isGeneralMeant: false };

/**
 * The ticks of somebody stay when a sheet is changed elsewhere and the list is read again, and when they come back from Settings. `at` is
 * the step that the asana was opened from, where it stands now.
 */
export const useTicks = (list: SaveList | undefined, at?: DraftSource['at']): UsedTicks => {
  const { value: chosen, keep, forget } = useKept('save-to', UNTOUCHED);
  const { held, fresh, isGeneralMeant } = chosen;
  const first = list === undefined ? new Set<string>() : firstTicks(list, at);
  const ticks = list === undefined || held === undefined ? first : ticksAfter(held.list, list, held.ticks);

  const setNew = (next: NewSheet): void => {
    const isDefaultMoved = list !== undefined && !isGeneralMeant && next.isTicked !== fresh.isTicked;
    keep({ ...chosen, fresh: next, ...(isDefaultMoved ? { held: { list, ticks: generalAfter({ list, ticks }, next, at) } } : {}) });
  };

  const toggle = (key: string): void => {
    if (list === undefined) return;
    const next = ticks.has(key) ? without(ticks, [key]) : new Set([...ticks, key]);
    keep({ fresh, held: { list, ticks: next }, isGeneralMeant: isGeneralMeant || byDefault(list).includes(key) });
  };

  return {
    ticks, toggle, fresh, forget,
    nameNew: (name) => setNew({ name, isTicked: name.trim() !== '' }),
    toggleNew: () => setNew({ ...fresh, isTicked: !fresh.isTicked }),
  };
};
