import type { JSX } from 'preact';
import { useMemo, useRef, useState } from 'preact/hooks';
import type { PartId } from '../../engine/drag.js';
import { jointsAt, nudged, nudgeWords, type Movement, type Way } from '../../engine/nudge.js';
import type { WorkingDocuments } from '../../engine/work.js';
import type { Session } from '../../store/session.js';
import { Button } from '../../ui/button.js';
import type { Moving } from './use-moving.js';

type Asana = WorkingDocuments['pose'];

interface NudgeProps {
  readonly session: Session<'pose'>;
  readonly asana: Asana;
  readonly part: PartId;
  readonly moving: Pick<Moving, 'bothSides' | 'isPulling'>;
}

interface PairProps {
  readonly movement: Movement;
  readonly onTap: (way: Way) => void;
}

/** A button at its limit keeps the focus, or a keyboard would lose its place with the last tap. */
const Pair = ({ movement, onTap }: PairProps): JSX.Element => (
  <div class="nudge-pair">
    {(['less', 'more'] as const).map((way) => (
      <Button key={way} atLimit={movement[way].isAtLimit} onClick={() => onTap(way)}>{movement[way].word}</Button>
    ))}
  </div>
);

/**
 * The way to move without pulling: two buttons for each movement of the joints that move this part, 5 degrees with every tap. Each
 * tap is one step for undo, and what it did is said below until something else changes the asana.
 */
export const Nudge = ({ session, asana, part, moving: { bothSides, isPulling } }: NudgeProps): JSX.Element => {
  const [said, setSaid] = useState<{ readonly text: string; readonly of: Asana }>();
  // Which buttons there are waits for the end of a pull, so that nothing jumps under the finger and no picture comes late.
  const still = useRef(asana);
  if (!isPulling) still.current = asana;
  const joints = useMemo(() => jointsAt(still.current, part), [still.current, part]);
  const tap = (movement: Movement, way: Way): void => {
    const nudge = { part, movement, way, bothSides };
    const { document: before } = session.state;
    const next = nudged(before, nudge);
    session.change(() => next);
    setSaid({ text: nudgeWords(before, next, nudge), of: session.state.document });
  };
  return (
    <div class="nudge">
      {joints.map(({ name, movements }) => (
        <div key={name} class="nudge-joint" role="group" aria-label={name}>
          <h2>{name}</h2>
          {movements.map((movement) => <Pair key={`${movement.bone} ${movement.channel}`} movement={movement} onTap={(way) => tap(movement, way)} />)}
        </div>
      ))}
      <p role="status">{said?.of === asana && said.text}</p>
    </div>
  );
};
