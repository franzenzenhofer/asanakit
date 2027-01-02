import { useState } from 'preact/hooks';
import { copiesOf } from '../../remix/copy.js';
import { goTo } from '../../router.js';
import { answerFrom } from '../../store/follow.js';
import { objectStore } from '../../store/opened.js';
import type { StoredObject } from '../../store/record.js';
import type { Message } from '../../ui/message.js';
import { edit } from '../work/way.js';
import { copyThereWords } from './words.js';

interface EditSeries {
  readonly onEdit: () => void;
  /** The question whether another copy is wanted. */
  readonly message: Message | undefined;
  readonly onDismiss: () => void;
}

/** The copy that was changed last. */
const copyOf = async (series: string): Promise<StoredObject | undefined> => copiesOf((await (await objectStore()).list()).objects, series)[0];

/** Edit of a bundled series. Where the teacher has a copy of it already, it asks first, so that nobody makes a second one by mistake. */
export const useEditSeries = (id: string): EditSeries => {
  const [copy, setCopy] = useState<StoredObject>();
  const another = (): void => edit({ kind: 'sheet', id });
  const ask = async (): Promise<void> => {
    const answer = await answerFrom(() => copyOf(id));
    // Without a store the builder says why nothing can be changed.
    if ('value' in answer && answer.value !== undefined) setCopy(answer.value);
    else another();
  };
  return {
    onEdit: () => void ask(),
    onDismiss: () => setCopy(undefined),
    message: copy && {
      text: copyThereWords(copy.name), tone: 'decision',
      actions: [{ label: 'Open your copy', run: () => goTo({ page: 'sheet-builder', id: copy.id }) }, { label: 'Make another copy', run: another }],
    },
  };
};
