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
import { StepsCommands, type GroupCommands, type MoveCommand } from './steps-commands.js';
import type { StartCommand } from './use-opening.js';
import { useTyping } from './use-typing.js';
import { holdUnit } from './words.js';

/** 108 breaths are the most that is counted, and an hour is the longest rest. */
const HOLD_LIMITS: Readonly<Record<Hold['unit'], Limits>> = { breaths: { min: 1, max: 108, step: 1 }, seconds: { min: 5, max: 3600, step: 5 } };

export interface StepCommands extends GroupCommands {
  readonly session: Session<'sheet'>;
  /** Asks for the asana that takes the place of this one. */
  readonly onSwap: (place: StepPlace) => void;
  /** Opens the asana of the step in the editor, for a change in this sheet. */
  readonly onChangeAsana: (place: StepPlace) => void;
  /** Says what it means that the asana of the step lives in this sheet alone. */
  readonly onOnlyHere: (place: StepPlace) => void;
}

interface StepDetailsProps extends StepCommands {
  readonly place: StepPlace;
  readonly name: string;
  readonly hasSides: boolean;
  /** Without a figure nobody knows what would be changed. */
  readonly hasFigure: boolean;
  readonly isOnlyHere: boolean;
  /** The command that has the focus from the start. */
  readonly startsAt: StartCommand | undefined;
}

/** A step that was moved shows its commands again, and they stand behind More. */
const movedBy = ({ startsAt }: Pick<StepDetailsProps, 'startsAt'>): MoveCommand | undefined => (startsAt === 'change' ? undefined : startsAt);

const NoteField = ({ session, place, note }: Pick<StepDetailsProps, 'session' | 'place'> & { readonly note: string }): JSX.Element => {
  const { typed, type, finish } = useTyping(session, (sheet, text) => editStep(sheet, place, { note: text }));
  return <TextArea label="Note" value={typed ?? note} onInput={type} onLeave={finish} />;
};

const More = (props: StepDetailsProps): JSX.Element => {
  const { session, place, onMoveBy, onMoveTo, onDuplicate, onRemove } = props;
  const { hold, breath, note, seenFrom } = stepDetails(session.state.document, place);
  const edit = (next: StepEdit): void => session.change((sheet) => editStep(sheet, place, next));
  return (
    <>
      <Segmented label="Count the hold in" choices={HOLD_UNITS} chosen={hold.unit} onChoose={(unit) => edit({ hold: inUnit(hold, unit) })} />
      <Select label="Breath" choices={BREATH_CHOICES} chosen={breath} onChoose={(next) => edit({ breath: next })} />
      <Select label="Seen from" choices={seenFromChoices(seenFrom)} chosen={seenFrom} onChoose={(next) => edit({ seenFrom: next })} />
      <NoteField session={session} place={place} note={note} />
      <StepsCommands sheet={session.state.document} places={[place]} startsAt={movedBy(props)} {...{ onMoveBy, onMoveTo, onDuplicate, onRemove }} />
    </>
  );
};

type AsanaCommandsProps = Pick<StepDetailsProps, 'place' | 'hasFigure' | 'startsAt' | 'onSwap' | 'onChangeAsana'>;

/** Another asana in the place of this one, or this one changed. */
const AsanaCommands = ({ place, hasFigure, startsAt, onSwap, onChangeAsana }: AsanaCommandsProps): JSX.Element => {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (startsAt === 'change') box.current?.querySelector<HTMLElement>('button:last-child')?.focus();
  }, []);
  return (
    <div ref={box} class="step-asana">
      <Button onClick={() => onSwap(place)}>Swap</Button>
      {hasFigure && <Button onClick={() => onChangeAsana(place)}>Change this asana</Button>}
    </div>
  );
};

/** What the teacher says about one step: the side, the hold and another asana at once, and the rest behind More. */
export const StepDetails = (props: StepDetailsProps): JSX.Element => {
  const { session, place, name, hasSides, isOnlyHere, onOnlyHere } = props;
  const { side, hold } = stepDetails(session.state.document, place);
  const [isMore, setMore] = useState(movedBy(props) !== undefined);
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
      <AsanaCommands {...props} />
      <div class="step-more">
        {isOnlyHere && <Button kind="link" onClick={() => onOnlyHere(place)}>Only in this sheet</Button>}
        <Disclosure label="More" open={isMore} onToggle={() => setMore(!isMore)}><More {...props} /></Disclosure>
      </div>
    </div>
  );
};
