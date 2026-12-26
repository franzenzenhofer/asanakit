import type { JSX } from 'preact';
import { MessagePlace } from '../../ui/message.js';
import { useStored } from '../use-stored.js';
import { faultWords } from '../words.js';
import { Unopened } from '../work/unopened.js';
import { useOpenWork } from '../work/use-work.js';
import { CollectionBody, type CollectionRoute } from './collection-body.js';
import { CollectionHead, type ShownCollection } from './collection-head.js';
import { readShelves } from './members.js';
import { collectionDesk } from './open-collection.js';

/** What is in it. Its rows need everything this device has, so they come a moment after the name. */
const Contents = ({ shown, route }: { readonly shown: ShownCollection; readonly route: CollectionRoute }): JSX.Element | null => {
  const { answer, retry } = useStored(readShelves);
  if (answer === undefined) return null;
  if ('fault' in answer) return <MessagePlace message={{ text: faultWords(answer.fault), tone: 'error', actions: [{ label: 'Retry', run: retry }] }} />;
  return <CollectionBody shown={shown} shelves={answer.value} route={route} />;
};

/** Sheets and asanas that belong together, in an order. One that was received stays as it came until it is made one's own. */
export const CollectionView = ({ route }: { readonly route: CollectionRoute }): JSX.Element => {
  const { answer, retry, open, title } = useOpenWork(route, collectionDesk);
  return (
    <div class="collection">
      <CollectionHead title={title} shown={open} />
      {answer && <Unopened kind="collection" answer={answer} onRetry={retry} />}
      {open && <Contents key={open.work.stored.id} shown={open} route={route} />}
    </div>
  );
};
