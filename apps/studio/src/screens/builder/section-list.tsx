import type { JSX, RefObject } from 'preact';
import { useMemo, useRef } from 'preact/hooks';
import { renameSection, repeatSection } from '../../engine/sheet-edits.js';
import type { ReadSection } from '../../engine/sheet-reading.js';
import type { StepPlace } from '../../engine/step-edits.js';
import { roundsWords } from '../../engine/step-words.js';
import { formatRoute } from '../../router.js';
import { Button, pressed } from '../../ui/button.js';
import { Icon } from '../../ui/icon.js';
import { Stepper } from '../../ui/stepper.js';
import type { Reorder } from '../../ui/use-reorder.js';
import { useStepOwner, type StepOwner } from '../sheet/use-step-owner.js';
import { NameField } from './name-field.js';
import { Step, type StepRowCommands } from './step.js';
import { useOpenable } from './use-openable.js';
import type { Opened, OpenedStep } from './use-opening.js';
import { roundsUnit, sectionName } from './words.js';

/** 108 rounds of the sun salutation are the most that is practised. */
const ROUNDS = { min: 1, max: 108, step: 1 };

export interface ListCommands extends StepRowCommands {
  /** Opens the settings of a section, or closes them when they are open. */
  readonly onToggle: (index: number) => void;
  readonly onRemoveSection: (index: number) => void;
}

interface SectionProps {
  readonly commands: ListCommands;
  readonly section: ReadSection;
  readonly index: number;
  readonly isOpen: boolean;
  /** Whether it was just made, and waits for its name. */
  readonly isNew: boolean;
  /** Its step that is open. */
  readonly openStep: OpenedStep | undefined;
  /** The indexes of its steps that are selected. Undefined while nobody selects. */
  readonly picked: readonly number[] | undefined;
  /** The ids of the asanas that live in this sheet alone. */
  readonly onlyHere: ReadonlySet<string>;
  readonly ownerOf: StepOwner;
  /** Of the sheet. The last step of all has nowhere to go. */
  readonly sectionCount: number;
  /** Whether the sheet that it was taken from can be opened. */
  readonly hasSource: boolean;
}

const Settings = ({ section: { name, repeat }, index, isNew, commands: { session, onToggle, onRemoveSection } }: SectionProps): JSX.Element => (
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

/** Below its name. A sheet that is not on this device keeps its name, and leads nowhere. */
const Source = ({ section: { from }, hasSource }: SectionProps): JSX.Element | null => {
  if (from === undefined) return null;
  return (
    <div class="section-from">
      {hasSource
        ? <a class="page-link" href={formatRoute({ page: 'sheet', id: from.id })}>From {from.name}</a>
        : <p class="sheet-fact">From {from.name}</p>}
    </div>
  );
};

const Steps = ({ section: { steps }, index, openStep, picked, onlyHere, ownerOf, commands }: SectionProps): JSX.Element => {
  if (steps.length === 0) return <p class="section-empty">No asanas yet.</p>;
  return (
    <ol class="object-rows step-rows">
      {steps.map((step, at) => (
        <Step
          key={at}
          step={step}
          place={{ section: index, step: at }}
          isOpen={openStep?.step === at}
          startsAt={openStep?.startsAt}
          picked={picked?.includes(at)}
          onlyHere={onlyHere}
          ownerOf={ownerOf}
          {...commands}
        />
      ))}
    </ol>
  );
};

const Section = (props: SectionProps): JSX.Element => {
  const { section: { name, repeat }, index, isOpen, commands } = props;
  const button = useRef<HTMLButtonElement>(null);
  const rounds = roundsWords(repeat);
  const toggle = (): void => {
    // The settings go away with what has the focus in them.
    button.current?.focus();
    commands.onToggle(index);
  };
  return (
    <section class="builder-section" data-open={isOpen} data-reorder>
      <h2>
        <button ref={button} type="button" class="section-button" aria-expanded={isOpen} onClick={pressed(toggle)}>
          <span class="section-name">{sectionName(name, index)}</span>
          {rounds !== undefined && <span class="section-rounds">{rounds}</span>}
          <Icon name={isOpen ? 'shut' : 'open'} />
        </button>
      </h2>
      <Source {...props} />
      {isOpen && <Settings {...props} commands={{ ...commands, onToggle: toggle }} />}
      <Steps {...props} />
    </section>
  );
};

/** Drawn again only when something in it changes: a letter in the name of a long sheet must not wait for all its steps. */
const StillSection = (props: SectionProps): JSX.Element => {
  const { section, index, isOpen, isNew, openStep, picked, onlyHere, ownerOf, sectionCount, hasSource, commands } = props;
  return useMemo(() => <Section {...props} />, [section, index, isOpen, isNew, openStep, picked?.join(), onlyHere, ownerOf, sectionCount, hasSource, commands]);
};

interface SectionListProps {
  readonly commands: ListCommands;
  readonly sections: readonly ReadSection[];
  readonly open: Opened | undefined;
  readonly picked: readonly StepPlace[] | undefined;
  readonly onlyHere: ReadonlySet<string>;
  readonly reorder: Reorder;
  /** Takes the focus when the section that had it is gone. */
  readonly place: RefObject<HTMLDivElement>;
}

/** The sheet as a list: each section with its settings behind its name, and its steps in order. */
export const SectionList = ({ sections, open, picked, onlyHere, reorder, place, commands }: SectionListProps): JSX.Element => {
  const isOpenable = useOpenable();
  const ownerOf = useStepOwner(sections, 'made-here');
  const [settings, step] = open !== undefined && 'step' in open ? [undefined, open] : [open, undefined];
  return (
    <div ref={place} class="builder-sections" role="group" aria-label="Sections" tabIndex={-1} {...reorder}>
      {sections.map((section, index) => (
        <StillSection
          key={index}
          section={section}
          index={index}
          isOpen={settings?.section === index}
          isNew={settings?.section === index && settings.isNew}
          openStep={step?.section === index ? step : undefined}
          picked={picked?.filter((one) => one.section === index).map((one) => one.step)}
          onlyHere={onlyHere}
          ownerOf={ownerOf}
          sectionCount={sections.length}
          hasSource={section.from !== undefined && isOpenable(section.from.id)}
          commands={commands}
        />
      ))}
    </div>
  );
};
