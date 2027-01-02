import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { StoredObject } from '../../store/record.js';
import { Dock } from '../../ui/dock.js';
import { SideButton } from '../../ui/round-button.js';
import { TaskBar } from '../../ui/task-bar.js';

const useEscape = (run: () => void): void => {
  useEffect(() => {
    const listen = ({ key }: KeyboardEvent): void => { if (key === 'Escape') run(); };
    window.addEventListener('keydown', listen);
    return (): void => window.removeEventListener('keydown', listen);
  }, [run]);
};

interface Picking {
  readonly isPicked: boolean;
  readonly onPick: () => void;
}

interface SelectSomeProps {
  readonly objects: readonly StoredObject[];
  /** The list with a tick on each of its cards. It asks for every object what its tick says and does. */
  readonly children: (pickingOf: (object: StoredObject) => Picking) => JSX.Element;
  readonly onDelete: (objects: readonly StoredObject[]) => void;
  readonly onClose: () => void;
}

/** Own sheets or asanas with a tick each, to delete some. It takes the place of the page until it is closed. */
export const SelectSome = ({ objects, children, onDelete, onClose }: SelectSomeProps): JSX.Element => {
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const chosen = objects.filter(({ id }) => picked.has(id));
  useEscape(onClose);
  const toggle = (id: string): void => setPicked(picked.has(id) ? new Set([...picked].filter((one) => one !== id)) : new Set([...picked, id]));
  return (
    <div class="task">
      <TaskBar title={`${chosen.length} chosen`} onClose={onClose} />
      {children(({ id }) => ({ isPicked: picked.has(id), onPick: () => toggle(id) }))}
      <Dock><SideButton icon="delete" word="Delete" atLimit={chosen.length === 0} onClick={() => onDelete(chosen)} /></Dock>
    </div>
  );
};
