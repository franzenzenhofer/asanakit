import { useEffect, useRef } from 'preact/hooks';
import type { WorkingDocuments } from '../../engine/work.js';
import type { PanelProps } from './panel.js';

type Asana = WorkingDocuments['pose'];

interface Gesture {
  /** Gives the asana from the one before the first change, so nothing that a slider passes on its way stays behind. */
  readonly change: (edit: (start: Asana) => Asana) => void;
  readonly end: () => void;
}

/** From the first change until the end, when a slider is let go or a field is left, is one step for undo. */
export const useGesture = (session: PanelProps['session']): Gesture => {
  const isOn = useRef(false);
  const end = (): void => {
    if (isOn.current) session.endGesture();
    isOn.current = false;
  };
  // The part can be taken off the page in the middle of it.
  useEffect(() => end, []);
  return {
    change: (edit): void => {
      if (!isOn.current) session.beginGesture();
      isOn.current = true;
      session.change((_asana, start) => edit(start));
    },
    end,
  };
};
