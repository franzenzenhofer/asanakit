import type { JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import {
  BREATH_CHOICES, editStep, HOLD_UNITS, inUnit, seenFromChoices, sideChoices, stepDetails, type Hold, type StepEdit, type StepPlace,
} from '../../engine/step-edits.js';
import type { Session } from '../../store/session.js';
import type { Limits } from '../../ui/amount.js';
import { Button } from '../../ui/button.js';
import { Disclosure } from '../../ui/disclosure.js';
import { Segmented } from '../../ui/segmented.js';
import { Select } from '../../ui/select.js';
import { Stepper } from '../../ui/stepper.js';
import { TextArea } from '../../ui/text-area.js';
import { useTyping } from './use-typing.js';
import { holdUnit } from './words.js';

/** 108 breaths are the most that is counted, and an hour is the longest rest. */
const HOLD_LIMITS: Readonly<Record<Hold['unit'], Limits>> = { breaths: { min: 1, max: 108, step: 1 }, seconds: { min: 5, max: 3600, step: 5 } };

export interface StepCommands {
  readonly session: Session<'sheet'>;
  readonly onDuplicate: (place: StepPlace) => void;
  readonly onRemove: (place: StepPlace) => void;
}

interface StepDetailsProps extends StepCommands {
  readonly place: StepPlace;
  readonly name: string;
  readonly hasSides: boolean;
}

const NoteField = ({ session, place, note }: Pick<StepDetailsProps, 'session' | 'place'> & { readonly note: string }): JSX.Element => {
  const { typed, type, finish } = useTyping(session, (sheet, text) => editStep(sheet, place, { note: text }));
  return <TextArea label="Note" value={typed ?? note} onInput={type} onLeave={finish} />;
};

const More = ({ session, place, onDuplicate, onRemove }: Omit<StepDetailsProps, 'name' | 'hasSides'>): JSX.Element => {
  const { hold, breath, note, seenFrom } = stepDetails(session.state.document, place);
  const edit = (next: StepEdit): void => session.change((sheet) => editStep(sheet, place, next));
  return (
    <>
      <Segmented label="Count the hold in" choices={HOLD_UNITS} chosen={hold.unit} onChoose={(unit) => edit({ hold: inUnit(hold, unit) })} />
      <Select label="Breath" choices={BREATH_CHOICES} chosen={breath} onChoose={(next) => edit({ breath: next })} />
      <Select label="Seen from" choices={seenFromChoices(seenFrom)} chosen={seenFrom} onChoose={(next) => edit({ seenFrom: next })} />
      <NoteField session={session} place={place} note={note} />
      <div class="step-commands">
        <Button onClick={() => onDuplicate(place)}>Duplicate</Button>
        <Button kind="destructive" onClick={() => onRemove(place)}>Remove</Button>
      </div>
    </>
  );
};

/** What the teacher says about one step: the side and the hold at once, and the rest behind More. */
export const StepDetails = ({ name, hasSides, ...step }: StepDetailsProps): JSX.Element => {
  const { session, place } = step;
  const { side, hold } = stepDetails(session.state.document, place);
  const [isMore, setMore] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const sides = sideChoices({ hasSides, chosen: side });
  const edit = (next: StepEdit): void => session.change((sheet) => editStep(sheet, place, next));

  // The row that opens may be the last one on the screen.
  useEffect(() => box.current?.scrollIntoView({ block: 'nearest' }), [isMore]);

  return (
    <div ref={box} class="step-details" role="group" aria-label={name}>
      <div class="step-first">
        {sides.length > 0 && <Select label="Side" choices={sides} chosen={side} onChoose={(next) => edit({ side: next })} />}
        <Stepper
          label="Hold"
          amount={hold.amount}
          limits={HOLD_LIMITS[hold.unit]}
          unit={holdUnit(hold.unit)}
          onChange={(amount) => edit({ hold: { unit: hold.unit, amount } })}
        />
      </div>
      <Disclosure label="More" open={isMore} onToggle={() => setMore(!isMore)}><More {...step} /></Disclosure>
    </div>
  );
};
