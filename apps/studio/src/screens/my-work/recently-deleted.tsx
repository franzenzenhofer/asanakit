import type { JSX, RefObject } from 'preact';
import { listWork } from '../../engine/listed-work.js';
import { goBack, pageOf } from '../../router.js';
import type { ObjectStore } from '../../store/objects.js';
import { isUnreadable, type StoredObject } from '../../store/record.js';
import { KEPT_DAYS } from '../../store/trash-time.js';
import type { DeletedObject } from '../../store/trash.js';
import { Button } from '../../ui/button.js';
import { MessagePlace } from '../../ui/message.js';
import { ObjectRow } from '../../ui/object-row.js';
import { OwnerMark } from '../../ui/owner-mark.js';
import { Toolbar } from '../../ui/toolbar.js';
import { useStored } from '../use-stored.js';
import { deletedWords, faultWords, kindWord, nameOf } from '../words.js';
import { CoverFigure, coverWords, useCover } from './cover.js';
import { useChanges } from './use-changes.js';

const listDeleted = (store: ObjectStore): Promise<readonly DeletedObject[]> => store.deleted();

interface DeletedRowProps {
  readonly deleted: DeletedObject;
  readonly onRestore: () => void;
}

const Row = ({ deleted: { object, deletedAt }, cover, coverPlace, note, onRestore }: DeletedRowProps & {
  readonly cover?: JSX.Element; readonly coverPlace?: RefObject<HTMLSpanElement>; readonly note: string | undefined;
}): JSX.Element => (
  <ObjectRow
    cover={cover}
    {...(coverPlace === undefined ? {} : { coverPlace })}
    name={<span class="object-name">{nameOf(object)}</span>}
    end={<Button onClick={onRestore}>Restore<span class="visually-hidden"> {nameOf(object)}</span></Button>}
  >
    {!isUnreadable(object) && <OwnerMark of={object} form="short" />}
    <p>{deletedWords(deletedAt, new Date())}</p>
    {note !== undefined && <p>{note}</p>}
  </ObjectRow>
);

const ReadableRow = ({ object, ...row }: DeletedRowProps & { readonly object: StoredObject }): JSX.Element => {
  const work = listWork(object);
  const { cover, coverPlace } = useCover(work);
  return <Row {...row} cover={<CoverFigure work={work} cover={cover} />} coverPlace={coverPlace} note={coverWords(cover)} />;
};

const DeletedRow = (row: DeletedRowProps): JSX.Element => {
  const { object } = row.deleted;
  if (isUnreadable(object)) return <Row {...row} note={`Studio cannot read this ${kindWord(object.kind)}`} />;
  return <ReadableRow {...row} object={object} />;
};

/** What was deleted in the last 30 days. Everything in it comes back as it was. */
export const RecentlyDeleted = (): JSX.Element => {
  const { answer, retry } = useStored(listDeleted);
  const { message, dismiss, restore } = useChanges();
  const deleted = answer && 'value' in answer ? answer.value : undefined;
  return (
    <div class="deleted">
      <Toolbar onBack={() => goBack({ page: 'home' })} />
      <h1 tabIndex={-1}>{pageOf({ page: 'deleted' }).title}</h1>
      <p>What you delete stays here for {KEPT_DAYS} days. After that it is gone for good. It is not part of a backup.</p>
      <MessagePlace message={message} onDismiss={dismiss} />
      {answer && 'fault' in answer && <MessagePlace message={{ text: faultWords(answer.fault), tone: 'error', actions: [{ label: 'Retry', run: retry }] }} />}
      {deleted?.length === 0 && <p>Nothing is here now.</p>}
      <ul class="object-rows">
        {deleted?.map((item) => (
          <DeletedRow key={item.number} deleted={item} onRestore={() => restore({ numbers: [item.number], objects: [item.object] })} />
        ))}
      </ul>
    </div>
  );
};
