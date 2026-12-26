import type { JSX } from 'preact';
import { listWork } from '../../engine/listed-work.js';
import type { ObjectStore } from '../../store/objects.js';
import { lastChangedFirst, type StoredObject } from '../../store/record.js';
import { Button, pressed } from '../../ui/button.js';
import { Dialog } from '../../ui/dialog.js';
import { MessagePlace } from '../../ui/message.js';
import { ObjectRow } from '../../ui/object-row.js';
import { CoverFigure, coverWords, useCover, type Work } from '../my-work/cover.js';
import { useStored } from '../use-stored.js';
import { dayWords, faultWords } from '../words.js';

/** A received sheet stays as it came, so it is not among them. */
const ownSheets = async (store: ObjectStore): Promise<readonly Work[]> => {
  const { objects } = await store.list();
  return objects.filter(({ kind, origin }) => kind === 'sheet' && origin === 'made-here').toSorted(lastChangedFirst).map((object) => listWork(object));
};

const SheetRow = ({ work, onPick }: { readonly work: Work; readonly onPick: () => void }): JSX.Element => {
  const { cover, coverPlace } = useCover(work);
  const missing = coverWords(cover);
  return (
    <ObjectRow
      cover={<CoverFigure work={work} cover={cover} />}
      coverPlace={coverPlace}
      name={<button type="button" class="object-name" onClick={pressed(onPick)}>{work.name}</button>}
    >
      <p>Changed {dayWords(work.object.changedAt, new Date())}</p>
      {missing !== undefined && <p>{missing}</p>}
    </ObjectRow>
  );
};

interface SheetPickerProps {
  /** Of the asana. */
  readonly name: string;
  /** Undefined for a new sheet. */
  readonly onPick: (sheet: StoredObject | undefined) => void;
  readonly onClose: () => void;
}

/** The sheets of the teacher, the one that was changed last first. */
export const SheetPicker = ({ name, onPick, onClose }: SheetPickerProps): JSX.Element => {
  const { answer, retry } = useStored(ownSheets);
  const sheets = answer && 'value' in answer ? answer.value : undefined;
  return (
    <Dialog title="Add to sheet" onClose={onClose} commands={<Button kind="primary" onClick={() => onPick(undefined)}>New sheet</Button>}>
      <p class="picked-asana">{sheets?.length === 0 ? `You have no sheet yet. ${name} can be the first step of a new one.` : `${name} goes to the end of the sheet.`}</p>
      {answer && 'fault' in answer && <MessagePlace message={{ text: faultWords(answer.fault), tone: 'error', actions: [{ label: 'Retry', run: retry }] }} />}
      <ul class="object-rows">{sheets?.map((work) => <SheetRow key={work.object.id} work={work} onPick={() => onPick(work.object)} />)}</ul>
    </Dialog>
  );
};
