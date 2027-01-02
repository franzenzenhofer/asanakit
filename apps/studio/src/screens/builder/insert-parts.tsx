import type { ComponentChildren, JSX, RefObject } from 'preact';
import { useRef } from 'preact/hooks';
import { tickedSteps } from '../../engine/insert-choice.js';
import type { OpenedParts } from '../../engine/insert-parts.js';
import { Button } from '../../ui/button.js';
import { Dialog } from '../../ui/dialog.js';
import { MessagePlace, type Message } from '../../ui/message.js';
import type { Owned } from '../../ui/owner-words.js';
import { Select } from '../../ui/select.js';
import { notLoadedIn } from '../sheet/load-sheet.js';
import { faultWords, notLoadedWords } from '../words.js';
import { PartsList } from './parts-list.js';
import { useChoosing, type Choosing } from './use-choosing.js';
import type { Inserting } from './use-inserting.js';
import { useParts, type FoundParts } from './use-parts.js';
import { notInsertedWords, placeChoices, tickedWords } from './words.js';

const NOT_HERE: Message = { text: 'This sheet is not on this device any more.', tone: 'error', actions: [] };

/** Why the sheet is not there, or not all of its figures. */
const noticeOf = ({ answer, retry }: FoundParts): Message | undefined => {
  if (answer === undefined) return undefined;
  const actions = [{ label: 'Retry', run: retry }];
  if ('fault' in answer) return { text: faultWords(answer.fault), tone: 'error', actions };
  if (answer.value === undefined) return NOT_HERE;
  const names = notLoadedIn(answer.value);
  return names.length === 0 ? undefined : { text: notLoadedWords(names), tone: 'error', actions };
};

interface CommandsProps extends Pick<Inserting, 'sections'> {
  readonly choosing: Choosing;
}

const Commands = ({ sections, choosing: { ticked, at, onPlace, progress, insert } }: CommandsProps): JSX.Element => (
  <>
    {sections.length > 0 && <Select label="Where it goes" choices={placeChoices(sections.map(({ name }) => name))} chosen={at} onChoose={onPlace} />}
    <p class="picker-count" role="status">{tickedWords({ sections: ticked.size, steps: tickedSteps(ticked) })}</p>
    <Button kind="primary" onClick={() => void insert()} disabled={ticked.size === 0} busy={progress === 'inserting'} busyLabel="Inserting">Insert</Button>
  </>
);

interface InsertPartsProps extends Inserting {
  readonly source: { readonly id: string; readonly name: string; readonly origin: Owned['origin'] };
  /** To the list of sheets. */
  readonly onBack: () => void;
}

interface FrameProps extends Pick<InsertPartsProps, 'source' | 'onBack' | 'onClose'> {
  readonly message: Message | undefined;
  readonly commands?: ComponentChildren;
  readonly commandsPlace?: RefObject<HTMLElement>;
  readonly children?: ComponentChildren;
}

const Frame = ({ source, onBack, onClose, message, children, ...commands }: FrameProps): JSX.Element => (
  <Dialog title={`Insert from ${source.name}`} onClose={onClose} {...commands}>
    <Button kind="link" onClick={onBack}>Choose another sheet</Button>
    <MessagePlace message={message} />
    {children}
  </Dialog>
);

const Parts = ({ from, message, ...props }: InsertPartsProps & Pick<FrameProps, 'message'> & { readonly from: OpenedParts }): JSX.Element => {
  const commandsPlace = useRef<HTMLElement>(null);
  const choosing = useChoosing(props, from);
  const { progress, insert, ticked, onTick } = choosing;
  const failure: Message = { text: notInsertedWords(props.source.name), tone: 'error', actions: [{ label: 'Retry', run: () => void insert() }] };
  return (
    <Frame {...props} message={progress === 'failed' ? failure : message} commands={<Commands sections={props.sections} choosing={choosing} />} commandsPlace={commandsPlace}>
      <PartsList sections={from.sections} origin={props.source.origin} ticked={ticked} onTick={onTick} end={commandsPlace} />
    </Frame>
  );
};

/** What to take from this sheet, and where it goes. */
export const InsertParts = (props: InsertPartsProps): JSX.Element => {
  const found = useParts(props.source.id);
  const { answer } = found;
  const from = answer && 'value' in answer ? answer.value : undefined;
  const message = noticeOf(found);
  return from === undefined ? <Frame {...props} message={message} /> : <Parts {...props} from={from} message={message} />;
};
