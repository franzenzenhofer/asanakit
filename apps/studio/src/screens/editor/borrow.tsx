import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { borrowed, type BodyRegion } from '../../engine/borrowed.js';
import type { PickableAsana } from '../../engine/sheet-edits.js';
import { CloseNames } from '../../ui/close-names.js';
import { MessagePlace } from '../../ui/message.js';
import { OwnerMark } from '../../ui/owner-mark.js';
import { PictureButton } from '../../ui/picture-button.js';
import { SearchField } from '../../ui/search-field.js';
import { Segmented } from '../../ui/segmented.js';
import { usePicks } from '../builder/use-picks.js';
import { faultWords } from '../words.js';
import type { PanelProps } from './panel.js';
import { REGIONS, takeFromWords } from './words.js';

interface LendersProps extends PanelProps {
  readonly region: BodyRegion;
}

/** What was borrowed last, and the asana that came of it: as long as it is open, the lender is marked. */
interface Borrowed {
  readonly region: BodyRegion;
  readonly lender: PickableAsana;
  readonly asana: PanelProps['state']['document'];
}

/** The Library in one row, and the teacher's own asanas in a search. Another tap takes the same part from another one. */
const Lenders = ({ session, state: { document }, region }: LendersProps): JSX.Element => {
  const { query, found, fault, retry } = usePicks({ readsOwn: 'for a search' });
  const [last, setLast] = useState<Borrowed>();
  const lenders = found.picks.filter(({ pose }) => pose.id !== document.id);
  const isLender = (lender: PickableAsana): boolean => last?.asana === document && last.region === region && last.lender.hash === lender.hash;
  const borrow = (lender: PickableAsana): void => {
    session.change((asana) => borrowed(asana, lender.pose, region));
    setLast({ region, lender, asana: session.state.document });
  };
  return (
    <div class="borrow-from">
      <p id="borrow-from">{takeFromWords(region)}</p>
      <SearchField label="Search asanas" value={query.typed.value} onInput={query.ask} />
      <MessagePlace message={fault && { text: faultWords(fault), tone: 'error', actions: [{ label: 'Retry', run: retry }] }} />
      <div role="status">{lenders.length === 0 && <p>No other asana has this name.</p>}</div>
      {lenders.length === 0 && <CloseNames names={found.closest} onChoose={query.ask} />}
      <ul class="picture-row" aria-labelledby="borrow-from">
        {lenders.map((lender) => (
          <li key={`${lender.origin} ${lender.pose.id}`}>
            <PictureButton
              view={{ pose: lender.pose, hash: lender.hash }} name={lender.pose.name} note={<OwnerMark of={{ kind: 'pose', origin: lender.origin, name: lender.pose.name }} form="short" />}
              isChosen={isLender(lender)} onClick={() => borrow(lender)}
            />
          </li>
        ))}
      </ul>
    </div>
  );
};

/** "Arms from Tree": first the part of the body, then an asana by its picture. */
export const Borrow = (props: PanelProps): JSX.Element => {
  const [region, setRegion] = useState<BodyRegion>();
  return (
    <section class="choose-borrow" aria-label="Borrow from another asana">
      <h2>Borrow from another asana</h2>
      <Segmented label="Part of the body" choices={REGIONS} chosen={region} onChoose={setRegion} />
      {region !== undefined && <Lenders {...props} region={region} />}
    </section>
  );
};
