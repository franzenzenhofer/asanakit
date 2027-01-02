import type { JSX } from 'preact';
import { libraryPoses } from '../../engine/library.js';
import { pageOf } from '../../router.js';
import { PageHead } from '../../ui/page-head.js';
import { SearchField } from '../../ui/search-field.js';
import { useWide } from '../../ui/use-wide.js';
import { countWords } from '../words.js';
import { NewSheet } from '../my-work/new-sheet.js';
import { AsanaIndex, asanaQuery } from './asana-index.js';
import { OwnPlaces } from './own-places.js';

/** On its own, because it alone changes with every letter; the index follows a moment later. */
const Search = (): JSX.Element =>
  <SearchField label={`Search ${countWords(libraryPoses().length, 'asana')}`} value={asanaQuery.typed.value} onInput={asanaQuery.ask} />;

/** Every bundled asana, to find one in seconds. */
export const Library = (): JSX.Element => {
  const isWide = useWide();
  return (
    <>
      <PageHead title={pageOf({ page: 'asanas' }).title} />
      <div class="library">
        <Search />
        <OwnPlaces />
        <div><AsanaIndex /></div>
        {isWide && <NewSheet />}
      </div>
    </>
  );
};
