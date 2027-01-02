import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { StoredObject } from '../../store/record.js';
import { Dock } from '../../ui/dock.js';
import { SideButton } from '../../ui/round-button.js';
import { TaskBar } from '../../ui/task-bar.js';
import type { Work } from '../my-work/cover.js';
import { PickedSheet } from './sheet-cards.js';

const useEscape = (run: () => void): void => {
  useEffect(() => {
    const listen = ({ key }: KeyboardEvent): void => { if (key === 'Escape') run(); };
    window.addEventListener('keydown', listen);
    return (): void => window.removeEventListener('keydown', listen);
  }, [run]);
};

interface SelectSheetsProps {
  readonly sheets: readonly Work[];
  readonly onDelete: (sheets: readonly StoredObject[]) => void;
  readonly onClose: () => void;
}

/** The own sheets with a tick each, to delete some. It takes the place of the start screen until it is closed. */
export const SelectSheets = ({ sheets, onDelete, onClose }: SelectSheetsProps): JSX.Element => {
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const chosen = sheets.filter(({ object }) => picked.has(object.id));
  useEscape(onClose);
  const toggle = (id: string) => (): void => setPicked(picked.has(id) ? new Set([...picked].filter((one) => one !== id)) : new Set([...picked, id]));
  return (
    <div class="task">
      <TaskBar title={`${chosen.length} chosen`} onClose={onClose} />
      <ul class="cards">
        {sheets.map((work) => <li key={work.object.id}><PickedSheet work={work} isPicked={picked.has(work.object.id)} onPick={toggle(work.object.id)} /></li>)}
      </ul>
      <Dock><SideButton icon="delete" word="Delete" atLimit={chosen.length === 0} onClick={() => onDelete(chosen.map(({ object }) => object))} /></Dock>
    </div>
  );
};
