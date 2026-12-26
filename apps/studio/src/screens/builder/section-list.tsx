import type { JSX, RefObject } from 'preact';
import { useMemo, useRef } from 'preact/hooks';
import { renameSection, repeatSection } from '../../engine/sheet-edits.js';
import type { ReadSection } from '../../engine/sheet-reading.js';
import type { StepPlace } from '../../engine/step-edits.js';
import { roundsWords } from '../../engine/step-words.js';
import { Button, pressed } from '../../ui/button.js';
import { Icon } from '../../ui/icon.js';
import { Stepper } from '../../ui/stepper.js';
import { NameField } from './name-field.js';
import { Step, type StepRowCommands } from './step.js';
import { roundsUnit, sectionName } from './words.js';

/** 108 rounds of the sun salutation are the most that is practised. */
const ROUNDS = { min: 1, max: 108, step: 1 };

export interface ListCommands extends StepRowCommands {
  /** Opens the settings of a section, or closes them when they are open. */
  readonly onToggle: (index: number) => void;
  readonly onRemoveSection: (index: number) => void;
}

interface SectionProps extends ListCommands {
  readonly section: ReadSection;
  readonly index: number;
  readonly isOpen: boolean;
  /** Whether it was just made, and waits for its name. */
  readonly isNew: boolean;
  /** The index of its step that is open. */
  readonly openStep: number | undefined;
}

const Settings = ({ section: { name, repeat }, index, isNew, session, onToggle, onRemoveSection }: SectionProps): JSX.Element => (
  <div class="section-settings">
    <NameField
      label="Name of this section"
      name={name}
      session={session}
      rename={(sheet, next) => renameSection(sheet, index, next)}
      onEnter={() => onToggle(index)}
      startsHere={isNew}
    />
    <Stepper label="Rounds" amount={repeat} limits={ROUNDS} unit={roundsUnit} onChange={(next) => session.change((sheet) => repeatSection(sheet, index, next))} />
    <Button kind="destructive" onClick={() => onRemoveSection(index)}>Remove section</Button>
  </div>
);

const Steps = ({ section: { steps }, index, openStep, session, onToggleStep, onDuplicate, onRemove }: SectionProps): JSX.Element => {
  if (steps.length === 0) return <p class="section-empty">No asanas yet.</p>;
  const commands = { session, onToggleStep, onDuplicate, onRemove };
  return (
    <ol class="object-rows">
      {steps.map((step, at) => <Step key={at} step={step} place={{ section: index, step: at }} isOpen={openStep === at} {...commands} />)}
    </ol>
  );
};

const Section = (props: SectionProps): JSX.Element => {
  const { section: { name, repeat }, index, isOpen } = props;
  const button = useRef<HTMLButtonElement>(null);
  const rounds = roundsWords(repeat);
  const toggle = (): void => {
    // The settings go away with what has the focus in them.
    button.current?.focus();
    props.onToggle(index);
  };
  return (
    <section class="builder-section" data-open={isOpen}>
      <h2>
        <button ref={button} type="button" class="section-button" aria-expanded={isOpen} onClick={pressed(toggle)}>
          <span class="section-name">{sectionName(name, index)}</span>
          {rounds !== undefined && <span class="section-rounds">{rounds}</span>}
          <Icon name={isOpen ? 'shut' : 'open'} />
        </button>
      </h2>
      {isOpen && <Settings {...props} onToggle={toggle} />}
      <Steps {...props} />
    </section>
  );
};

/** Drawn again only when something in it changes: a letter in the name of a long sheet must not wait for all its steps. */
const StillSection = (props: SectionProps): JSX.Element => {
  const { section, index, isOpen, isNew, openStep, session, onToggle, onRemoveSection, onToggleStep, onDuplicate, onRemove } = props;
  return useMemo(
    () => <Section {...props} />,
    [section, index, isOpen, isNew, openStep, session, onToggle, onRemoveSection, onToggleStep, onDuplicate, onRemove],
  );
};

/** What is open in the list: the settings of a section, or a step. One thing at a time, so that it is plain what a field belongs to. */
export type Opened =
  | { readonly section: number; readonly isNew: boolean }
  | StepPlace;

interface SectionListProps extends ListCommands {
  readonly sections: readonly ReadSection[];
  readonly open: Opened | undefined;
  /** Takes the focus when the section that had it is gone. */
  readonly place: RefObject<HTMLDivElement>;
}

/** The sheet as a list: each section with its settings behind its name, and its steps in order. */
export const SectionList = ({ sections, open, place, ...commands }: SectionListProps): JSX.Element => {
  const [settings, step] = open !== undefined && 'step' in open ? [undefined, open] : [open, undefined];
  return (
    <div ref={place} class="builder-sections" role="group" aria-label="Sections" tabIndex={-1}>
      {sections.map((section, index) => (
        <StillSection
          key={index}
          section={section}
          index={index}
          isOpen={settings?.section === index}
          isNew={settings?.section === index && settings.isNew}
          openStep={step?.section === index ? step.step : undefined}
          {...commands}
        />
      ))}
    </div>
  );
};
