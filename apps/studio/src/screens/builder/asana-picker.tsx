import type { ComponentChildren, JSX } from 'preact';
import { useId } from 'preact/hooks';
import { isTyped } from '../../engine/search.js';
import type { ListedAsana, Shelves } from '../../engine/pick-list.js';
import type { PickableAsana } from '../../engine/sheet-edits.js';
import { pressed } from '../../ui/button.js';
import { CloseNames } from '../../ui/close-names.js';
import { Figure } from '../../ui/figure.js';
import { Icon } from '../../ui/icon.js';
import { MessagePlace } from '../../ui/message.js';
import { OwnerMark } from '../../ui/owner-mark.js';
import { ownerWords } from '../../ui/owner-words.js';
import { SearchField } from '../../ui/search-field.js';
import { faultWords } from '../words.js';
import { usePicks } from './use-picks.js';

/** What a tap on an asana does. */
const PURPOSES = {
  add: { command: 'Add', icon: <Icon name="plus" /> },
  swap: { command: 'Swap for', icon: undefined },
} as const;

interface PicksProps {
  readonly purpose: keyof typeof PURPOSES;
  readonly place: 'tile' | 'sample';
  readonly onPick: (asana: PickableAsana) => void;
}

/** The whole tile is the button, so a thumb cannot miss it. */
const Pick = ({ asana, purpose, place, onPick }: PicksProps & { readonly asana: PickableAsana }): JSX.Element => {
  const { pose, pose: { name }, hash, origin } = asana;
  const owned = { kind: 'pose', origin, name };
  const whose = ownerWords(owned, 'short');
  const { command, icon } = PURPOSES[purpose];
  return (
    <li>
      <button type="button" class="pick" aria-label={[`${command} ${name}`, ...(whose === undefined ? [] : [whose.toLowerCase()])].join(', ')} onClick={pressed(() => onPick(asana))}>
        <Figure view={{ pose, hash }} place={place} caption="beside" />
        <span class="pick-name">{icon}{name}</span>
        <OwnerMark of={owned} form="short" />
      </button>
    </li>
  );
};

const Picks = ({ asanas, ...props }: PicksProps & { readonly asanas: readonly PickableAsana[] }): JSX.Element => (
  <ul class="picks" data-place={props.place}>
    {asanas.map((asana) => <Pick key={`${asana.origin} ${asana.pose.id}`} asana={asana} {...props} />)}
  </ul>
);

export interface PickGroup {
  readonly title: string;
  readonly asanas: readonly PickableAsana[];
}

const Group = ({ title, children }: { readonly title: string; readonly children: ComponentChildren }): JSX.Element => {
  const id = useId();
  return (
    <section class="pick-group" aria-labelledby={id}>
      <h3 id={id}>{title}</h3>
      {children}
    </section>
  );
};

interface AsanaPickerProps extends PicksProps {
  /** What is offered before anybody searches, in place of the whole Library. Groups without an asana are left out. */
  readonly suggest?: (shelves: Shelves<ListedAsana, ListedAsana>) => readonly PickGroup[];
}

/** The Library with a search, and what the teacher made when it is searched for. It stays open: each tap picks one more. */
export const AsanaPicker = ({ suggest, ...props }: AsanaPickerProps): JSX.Element => {
  const { query, found, shelves, fault, retry } = usePicks({ readsOwn: suggest === undefined ? 'for a search' : 'at once' });
  const isSuggesting = suggest !== undefined && !isTyped(query.asked.value);
  const groups = isSuggesting && shelves !== undefined ? suggest(shelves).filter(({ asanas }) => asanas.length > 0) : [];
  // Until the asanas of the teacher are there nothing is shown, because they would push the others away under a finger.
  const isWaiting = isSuggesting && shelves === undefined;
  const isNothing = found.picks.length === 0;
  return (
    <div class="picker">
      <SearchField label="Search asanas" value={query.typed.value} onInput={query.ask} />
      <MessagePlace message={fault && { text: faultWords(fault), tone: 'error', actions: [{ label: 'Retry', run: retry }] }} />
      <div role="status">{isNothing && <p>No asana has this name.</p>}</div>
      {isNothing && <CloseNames names={found.closest} onChoose={query.ask} />}
      {groups.map(({ title, asanas }) => <Group key={title} title={title}><Picks asanas={asanas} {...props} /></Group>)}
      {groups.length === 0 && !isWaiting && <Picks asanas={found.picks} {...props} />}
    </div>
  );
};
