import type { JSX } from 'preact';
import { libraryPose } from '../../engine/library.js';
import { formatRoute } from '../../router.js';
import type { ObjectStore } from '../../store/objects.js';
import { AsanaTile } from '../../ui/asana-tile.js';
import { Button } from '../../ui/button.js';
import { Checkbox } from '../../ui/checkbox.js';
import { Figure } from '../../ui/figure.js';
import type { Changes } from '../my-work/use-changes.js';
import { useStored } from '../use-stored.js';
import { SelectSome } from '../work/select-some.js';
import { Tiles } from './asana-cards.js';
import type { Shown } from './find.js';
import type { OwnAsana } from './own-asanas.js';

const readHasCollections = async (store: ObjectStore): Promise<boolean> => (await store.list()).objects.some(({ kind }) => kind === 'collection');

/** The way to the collections, as soon as there is one. */
const Collections = (): JSX.Element | null => {
  const { answer } = useStored(readHasCollections);
  if (answer === undefined || !('value' in answer) || !answer.value) return null;
  return <p><a class="page-link" href={formatRoute({ page: 'my-work', tab: 'collections' })}>Your collections</a></p>;
};

/** Somebody sits and waits, more softly than an asana that is there. */
const NothingYet = (): JSX.Element => {
  const sitting = libraryPose('sukhasana');
  return (
    <div class="nothing-yet">
      {sitting !== undefined && <span aria-hidden="true"><Figure view={{ ...sitting, camera: 'front' }} place="tile" caption="beside" fills="middle" /></span>}
      <h2>Nothing of yours yet</h2>
      <p>Open an asana, tap Edit and change it. Once it is saved, you find it here.</p>
    </div>
  );
};

interface OwnShelfProps {
  readonly asanas: readonly Shown[];
  /** Whether the store has answered. */
  readonly isKnown: boolean;
  readonly onSelect: () => void;
}

/** What the teacher made or kept, the last change first. */
export const OwnShelf = ({ asanas, isKnown, onSelect }: OwnShelfProps): JSX.Element => (
  <>
    {asanas.length === 0 && isKnown && <NothingYet />}
    {asanas.length > 0 && (
      <>
        <div class="tiles-line"><Button onClick={onSelect}>Select</Button></div>
        <Tiles asanas={asanas} areYours />
      </>
    )}
    <Collections />
  </>
);

interface SelectAsanasProps {
  readonly asanas: readonly OwnAsana[];
  readonly changes: Changes;
  readonly onClose: () => void;
}

/** The own asanas with a tick each. */
export const SelectAsanas = ({ asanas, changes, onClose }: SelectAsanasProps): JSX.Element => (
  <SelectSome objects={asanas.map(({ object }) => object)} onClose={onClose} onDelete={(objects) => { changes.remove(objects); onClose(); }}>
    {(pickingOf) => (
      <ul class="tiles">
        {asanas.map(({ object, pose }) => {
          const { isPicked, onPick } = pickingOf(object);
          return <AsanaTile key={object.id} view={{ pose, hash: object.hash }} name={<Checkbox label={pose.name} checked={isPicked} onToggle={onPick} />} />;
        })}
      </ul>
    )}
  </SelectSome>
);
