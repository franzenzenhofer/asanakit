import type { JSX } from 'preact';
import type { Dial } from '../../engine/dials.js';
import type { WorkingDocuments } from '../../engine/work.js';
import { RangeField } from '../../ui/range-field.js';
import type { PanelProps } from './panel.js';
import { useGesture } from './use-gesture.js';

type Asana = WorkingDocuments['pose'];

interface DialListProps<Key extends string> extends Pick<PanelProps, 'session'> {
  readonly dials: readonly Dial<Key>[];
  /** Gives the asana with this dial at so many degrees. */
  readonly turn: (asana: Asana, key: Key, degrees: number) => Asana;
}

/** Sliders that turn something of the asana. */
export const DialList = <Key extends string>({ session, dials, turn }: DialListProps<Key>): JSX.Element => {
  const { change, end } = useGesture(session);
  return (
    <>
      {dials.map(({ key, isFixed, ...dial }) => (
        <RangeField
          key={key} {...dial} disabled={isFixed} onSlideEnd={end}
          onSlide={(degrees) => change((start) => turn(start, key, degrees))} onType={(degrees) => session.change((asana) => turn(asana, key, degrees))}
        />
      ))}
    </>
  );
};
