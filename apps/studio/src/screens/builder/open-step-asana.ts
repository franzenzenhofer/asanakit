import type { ReadStep, WhyMissing } from '../../engine/sheet-reading.js';
import { entryAt } from '../../engine/step-asana.js';
import type { StepPlace } from '../../engine/step-edits.js';
import { scopeAt } from '../../remix/scope.js';
import { objectStore } from '../../store/opened.js';
import { SheetAsana } from '../../store/sheet-asana.js';
import type { Workbench } from './workbench.js';

/** The asana of a step, open for changes in this sheet. */
export interface StepAsana {
  readonly asana: SheetAsana;
  /** The numbers of the step, and those of the other steps with the same asana. No change of an asana moves a step. */
  readonly numbers: readonly number[];
  readonly also: readonly number[];
  /** Whether My work has the asana that the step showed. */
  readonly isKept: boolean;
}

/** Undefined when the sheet has no step there. Without a figure nobody knows what would be changed. */
export const openStepAsana = async (bench: Workbench, place: StepPlace): Promise<StepAsana | { readonly missing: WhyMissing } | undefined> => {
  await bench.learn();
  const { sections } = bench.look();
  const stepAt = ({ section, step }: StepPlace): ReadStep | undefined => sections[section]?.steps[step];
  const step = stepAt(place);
  if (step === undefined) return undefined;
  if ('missing' in step.figure) return step.figure;
  const { session } = bench;
  const kept = new Set((await (await objectStore()).refs()).flatMap(({ kind, id }) => (kind === 'pose' ? [id] : [])));
  const scope = await scopeAt(session.state.document, place, { pose: step.figure.pose, bases: session.bases, kept });
  return {
    asana: new SheetAsana({ sheet: session, place, scope, onStep: () => void bench.learn() }),
    numbers: step.words.numbers,
    also: scope.others.flatMap((other) => stepAt(other)?.words.numbers ?? []),
    isKept: kept.has(entryAt(session.state.document, place).id),
  };
};
