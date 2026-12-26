import type { JSX } from 'preact';
import { useMemo } from 'preact/hooks';
import { lostClaims } from '../../engine/claim-words.js';
import { footingOf, isHeld, PART_IDS, partName, plant, release, twinOf, type PartId } from '../../engine/drag.js';
import type { WorkingDocuments } from '../../engine/work.js';
import { Button } from '../../ui/button.js';
import { Checkbox } from '../../ui/checkbox.js';
import type { Choice } from '../../ui/choice.js';
import { Select } from '../../ui/select.js';
import type { PanelProps } from './panel.js';

const label = (part: PartId): string => partName(part).replace(/^./, (first) => first.toUpperCase());

const PARTS: readonly Choice<PartId>[] = PART_IDS.map((value) => ({ value, label: label(value) }));

/** Before anybody has taken a part. */
const NONE: Choice<'none'> = { value: 'none', label: 'Pull a dot, or choose here', disabled: true };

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

/** What the change has made untrue. A pull does not stop for it: a teacher may want just that. */
const LostClaims = ({ asana, isPulling }: { readonly asana: WorkingDocuments['pose']; readonly isPulling: boolean }): JSX.Element => {
  const text = useMemo(() => (isPulling ? undefined : lostClaims(asana)), [asana, isPulling]);
  return <p class="move-claims" role="status">{text}</p>;
};

/** The part of the body that the dots and the buttons are about. */
export const Move = ({ session, state: { document }, moving }: PanelProps): JSX.Element => {
  const { picked, pick, bothSides, toggleBothSides, isPulling } = moving;
  return (
    <div class="move">
      <Select<PartId | 'none'>
        label="Part of the body"
        choices={picked === undefined ? [NONE, ...PARTS] : PARTS}
        chosen={picked ?? 'none'}
        onChoose={(part) => { if (part !== 'none') pick(part); }}
      />
      {picked !== undefined && <Footing session={session} asana={document} part={picked} />}
      <Checkbox label="Both sides" checked={bothSides} disabled={picked !== undefined && twinOf(picked) === undefined} onToggle={toggleBothSides} />
      <LostClaims asana={document} isPulling={isPulling} />
    </div>
  );
};
