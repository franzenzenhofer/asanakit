import { signal } from '@preact/signals';
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { findsMore, givenAs, givenBy, hasOtherSide, jointDials, PART_CHOICES, turned, type BodyPart, type BoneMode } from '../../engine/joint-dials.js';
import type { WorkingDocuments } from '../../engine/work.js';
import { Checkbox } from '../../ui/checkbox.js';
import { MessagePlace } from '../../ui/message.js';
import { Segmented } from '../../ui/segmented.js';
import { Select } from '../../ui/select.js';
import { DialList } from './dial-list.js';
import type { EditedAsana, PanelProps } from './panel.js';

/** What somebody works on. It lasts as long as the page is loaded, so another tab in between changes nothing. */
const chosenPart = signal<BodyPart>('thighL');
const onBothSides = signal(false);

const MODES = [{ value: 'joint', label: 'Joint angles' }, { value: 'aim', label: 'Direction' }] as const;

const DIRECTION = 'Counted from the whole figure, whatever the rest of the limb does.';

/** The finding itself stands below the panel, in the line of the body check. */
const FOUND_MORE = 'The figure has not moved. Joint angles are checked more closely than a direction, and the body check has found something. Undo takes the angles back.';

interface ModeProps extends EditedAsana {
  readonly part: Exclude<BodyPart, 'whole'>;
  readonly mode: BoneMode;
}

const Mode = ({ session, state: { document }, part, mode }: ModeProps): JSX.Element => {
  const [foundIn, setFoundIn] = useState<WorkingDocuments['pose']['figure']>();
  const choose = (next: BoneMode): void => {
    const before = session.state.document;
    session.change((asana) => givenAs(asana, part, next, onBothSides.value ? 'both' : 'one'));
    const after = session.state.document;
    setFoundIn(findsMore(before, after, session.base) ? after.figure : undefined);
  };
  const isNews = foundIn !== undefined && foundIn === document.figure;
  return (
    <>
      <Segmented label="Given by" choices={MODES} chosen={mode} onChoose={choose} />
      <MessagePlace message={isNews ? { text: FOUND_MORE, tone: 'decision', actions: [] } : undefined} />
      {mode === 'aim' && <p class="precise-hint">{DIRECTION}</p>}
    </>
  );
};

/** One joint after the other: how it is given, and a slider for each movement that it has. */
export const PreciseAngles = ({ session, state }: PanelProps): JSX.Element => {
  const part = chosenPart.value;
  const mode = givenBy(state.document, part);
  const sides = onBothSides.value ? 'both' : 'one';
  return (
    <div class="precise-part">
      <Select label="Joint" choices={PART_CHOICES} chosen={part} onChoose={(next) => { chosenPart.value = next; }} />
      {part !== 'whole' && mode && <Mode key={part} session={session} state={state} part={part} mode={mode} />}
      {hasOtherSide(part) && <Checkbox label="Both sides" checked={onBothSides.value} onToggle={() => { onBothSides.value = !onBothSides.value; }} />}
      <DialList key={part} session={session} dials={jointDials(state.document, part)} turn={(asana, key, degrees) => turned(asana, { part, key, sides }, degrees)} />
    </div>
  );
};
