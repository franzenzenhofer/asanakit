import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { entryAt } from '../../engine/step-asana.js';
import type { StepPlace } from '../../engine/step-edits.js';
import { sheetCopyOf } from '../../remix/scope.js';
import { answerFrom, type Answer } from '../../store/follow.js';
import { objectStore } from '../../store/opened.js';
import { Button } from '../../ui/button.js';
import { Dialog } from '../../ui/dialog.js';
import { MessagePlace } from '../../ui/message.js';
import { faultWords } from '../words.js';
import { poseAt } from './places.js';
import { keptWords, onlyHereWords } from './scope-words.js';
import type { OpenWork, Workbench } from './workbench.js';

const keep = async ({ session: { state: { document }, bases } }: Workbench, id: string): Promise<void> => {
  const change = await sheetCopyOf(document, id, bases);
  await (await objectStore()).change([change]);
};

interface OnlyHereDialogProps {
  readonly work: OpenWork;
  readonly place: StepPlace;
  readonly onClose: () => void;
}

/** What it means that an asana is only in this sheet, and the way to have it in My work too. */
export const OnlyHereDialog = ({ work: { bench, state: { document } }, place, onClose }: OnlyHereDialogProps): JSX.Element => {
  const [answer, setAnswer] = useState<Answer<void>>();
  const [isBusy, setBusy] = useState(false);
  const entry = entryAt(document, place);
  const name = 'name' in entry ? entry.name : entry.id;
  const numbers = bench.look().sections.flatMap(({ steps }, section) =>
    steps.flatMap(({ words }, step) => (poseAt(document, { section, step }) === entry.id ? words.numbers : [])));
  const isKept = answer !== undefined && 'value' in answer;
  const save = async (): Promise<void> => {
    setBusy(true);
    setAnswer(await answerFrom(() => keep(bench, entry.id)));
    setBusy(false);
  };
  return (
    <Dialog title="Only in this sheet" onClose={onClose}>
      {!isKept && <p>{onlyHereWords(name, numbers)}</p>}
      <MessagePlace message={answer && { text: 'fault' in answer ? faultWords(answer.fault) : keptWords(name), tone: 'fault' in answer ? 'error' : 'done', actions: [] }} />
      {!isKept && <Button kind="primary" busy={isBusy} busyLabel="Saving" onClick={() => void save()}>Save to my asanas</Button>}
    </Dialog>
  );
};
