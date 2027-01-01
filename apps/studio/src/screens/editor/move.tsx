import type { JSX } from 'preact';
import { footingOf, isHeld, PART_IDS, partName, plant, release, twinOf, type PartId } from '../../engine/drag.js';
import type { WorkingDocuments } from '../../engine/work.js';
import { Button } from '../../ui/button.js';
import { Checkbox } from '../../ui/checkbox.js';
import type { Choice } from '../../ui/choice.js';
import { Select } from '../../ui/select.js';
import { Nudge } from './nudge.js';
import type { PanelProps } from './panel.js';

const label = (part: PartId): string => partName(part).replace(/^./, (first) => first.toUpperCase());

const PARTS: readonly Choice<PartId>[] = PART_IDS.map((value) => ({ value, label: label(value) }));

const HOW = 'Pull a dot to move the figure, or tap one for small steps.';

/** Before anybody has taken a part. */
const NONE: Choice<'none'> = { value: 'none', label: 'None yet', disabled: true };

interface FootingProps extends Pick<PanelProps, 'session'> {
  readonly asana: WorkingDocuments['pose'];
  readonly part: PartId;
}

/** Whether the floor holds this part, and the way to change that. */
const Footing = ({ session, asana, part }: FootingProps): JSX.Element => {
  const footing = footingOf(asana, part);
  const isTrunkHeld = isHeld(asana, part);
  const are = part === 'hips' ? 'are' : 'is';
  const text = isTrunkHeld
    ? `The ${partName(part)} cannot move while the trunk is held on the floor.`
    : { planted: `The ${partName(part)} ${are} held on the floor.`, resting: `The ${partName(part)} ${are} on the floor, but not held there.`, free: '' }[footing];
  return (
    <div class="move-footing">
      <p role="status">{text}</p>
      {(isTrunkHeld || footing === 'planted') && <Button onClick={() => session.change((now) => release(now, part))}>Release</Button>}
      {!isTrunkHeld && footing === 'resting' && <Button onClick={() => session.change((now) => plant(now, part))}>Hold it there</Button>}
    </div>
  );
};

/**
 * The part of the body that the dots and the buttons are about. Its small steps come right after the list, for whoever chooses there with
 * the keys. Only a part that the trunk holds has to be let go first.
 */
export const Move = ({ session, state: { document }, moving }: PanelProps): JSX.Element => {
  const { picked, pick, bothSides, toggleBothSides } = moving;
  const footing = picked !== undefined && <Footing session={session} asana={document} part={picked} />;
  const isStuck = picked !== undefined && isHeld(document, picked);
  return (
    <div class="move">
      <p role="status" class={picked === undefined ? undefined : 'visually-hidden'}>{picked === undefined ? HOW : label(picked)}</p>
      <Select<PartId | 'none'>
        label="Part of the body"
        choices={picked === undefined ? [NONE, ...PARTS] : PARTS}
        chosen={picked ?? 'none'}
        onChoose={(part) => { if (part !== 'none') pick(part); }}
      />
      {isStuck && footing}
      {picked !== undefined && <Nudge key={picked} session={session} asana={document} part={picked} moving={moving} />}
      {!isStuck && footing}
      <Checkbox label="Move both sides together" checked={bothSides} disabled={picked !== undefined && twinOf(picked) === undefined} onToggle={toggleBothSides} />
    </div>
  );
};
