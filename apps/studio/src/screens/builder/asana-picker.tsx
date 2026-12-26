import type { JSX } from 'preact';
import type { PickableAsana } from '../../engine/sheet-edits.js';
import { pressed } from '../../ui/button.js';
import { CloseNames } from '../../ui/close-names.js';
import { Figure } from '../../ui/figure.js';
import { Icon } from '../../ui/icon.js';
import { MessagePlace } from '../../ui/message.js';
import { SearchField } from '../../ui/search-field.js';
import { faultWords } from '../words.js';
import { usePicks } from './use-picks.js';

interface PickProps {
  readonly asana: PickableAsana;
  readonly place: 'tile' | 'sample';
  readonly onPick: (asana: PickableAsana) => void;
}

/** The whole tile is the button, so a thumb cannot miss it. */
const Pick = ({ asana, place, onPick }: PickProps): JSX.Element => {
  const { pose, hash, isOwn } = asana;
  return (
    <li>
      <button type="button" class="pick" aria-label={`Add ${pose.name}${isOwn ? ', mine' : ''}`} onClick={pressed(() => onPick(asana))}>
        <Figure view={{ pose, hash }} place={place} caption="beside" />
        <span class="pick-name"><Icon name="plus" />{pose.name}</span>
        {isOwn && <span class="pick-mine">Mine</span>}
      </button>
    </li>
  );
};

/** The Library with a search, and what the teacher made when it is searched for. It stays open: each tap picks one more. */
export const AsanaPicker = ({ place, onPick }: Pick<PickProps, 'place' | 'onPick'>): JSX.Element => {
  const { query, found, fault, retry } = usePicks();
  const isNothing = found.picks.length === 0;
  return (
    <div class="picker">
      <SearchField label="Search asanas" value={query.typed.value} onInput={query.ask} />
      <MessagePlace message={fault && { text: faultWords(fault), tone: 'error', actions: [{ label: 'Retry', run: retry }] }} />
      <div role="status">{isNothing && <p>No asana has this name.</p>}</div>
      {isNothing && <CloseNames names={found.closest} onChoose={query.ask} />}
      <ul class="picks" data-place={place}>
        {found.picks.map((asana) => <Pick key={`${asana.isOwn ? 'own' : 'library'} ${asana.pose.id}`} asana={asana} place={place} onPick={onPick} />)}
      </ul>
    </div>
  );
};
