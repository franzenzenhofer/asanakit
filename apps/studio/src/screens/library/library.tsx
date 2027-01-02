import type { JSX } from 'preact';
import { libraryPoses } from '../../engine/library.js';
import { pageOf } from '../../router.js';
import { PageHead } from '../../ui/page-head.js';
import { SearchField } from '../../ui/search-field.js';
import { countWords } from '../words.js';
import { AsanaIndex, asanaQuery } from './asana-index.js';

/** On its own, because it alone changes with every letter; the index follows a moment later. */
const Search = (): JSX.Element =>
  <SearchField label={`Search ${countWords(libraryPoses().length, 'asana')}`} value={asanaQuery.typed.value} onInput={asanaQuery.ask} />;

/** Every bundled asana, to find one in seconds. */
export const Library = (): JSX.Element => (
  <>
    <PageHead title={pageOf({ page: 'asanas' }).title} />
    <div class="library">
      <Search />
      <div><AsanaIndex /></div>
    </div>
  </>
);
