import type { RefObject } from 'preact';
import { useState } from 'preact/hooks';
import { itemKey, removeItems, shiftItems, type Way } from '../../engine/collection-edits.js';
import type { Session } from '../../store/session.js';
import type { Member } from '../builder/members.js';
import { placeWords } from './words.js';

export interface Selecting {
  /** By `itemKey`. Undefined while nobody selects. */
  readonly picked: ReadonlySet<string> | undefined;
  readonly toggle: (key: string) => void;
  readonly start: () => void;
  readonly end: () => void;
  /** Where things are after a move. */
  readonly said: string;
  readonly move: (way: Way) => void;
  readonly takeOut: () => void;
}

interface Selected {
  readonly members: readonly Member[];
  readonly session: Session<'collection'> | undefined;
  /** Holds the rows. */
  readonly list: RefObject<HTMLElement>;
  readonly onTakenOut: (names: readonly string[]) => void;
}

/** The items that somebody has chosen to move or to take out. */
export const useSelecting = ({ members, session, list, onTakenOut }: Selected): Selecting => {
  const [picked, setPicked] = useState<ReadonlySet<string>>();
  const [said, setSaid] = useState('');
  // One that another tab took out meanwhile is chosen no longer.
  const chosen = new Set(members.map(({ item }) => itemKey(item)).filter((key) => picked?.has(key)));
  const names = new Map(members.map(({ item, name }) => [itemKey(item), name]));

  const end = (): void => {
    setPicked(undefined);
    setSaid('');
  };
  const move = (way: Way): void => {
    session?.change((collection) => shiftItems(collection, chosen, way));
    const { items = [] } = session?.state.document ?? {};
    const moved = items.flatMap((item, index) => (chosen.has(itemKey(item)) ? [{ name: names.get(itemKey(item)) ?? item.id, place: index + 1 }] : []));
    setSaid(placeWords(moved, items.length, way));
    // The one that leads the way has to stay in view, once the rows stand in their new order.
    const lead = moved.at(way === 'up' ? 0 : -1)?.place ?? 1;
    requestAnimationFrame(() => list.current?.children[lead - 1]?.scrollIntoView({ block: 'nearest' }));
  };
  const takeOut = (): void => {
    session?.change((collection) => removeItems(collection, chosen));
    end();
    onTakenOut([...chosen].map((key) => names.get(key) ?? key));
  };
  const toggle = (key: string): void => setPicked(chosen.has(key) ? new Set([...chosen].filter((other) => other !== key)) : new Set([...chosen, key]));

  return { picked: picked && chosen, toggle, start: () => setPicked(new Set()), end, said, move, takeOut };
};
