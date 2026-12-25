import { useState } from 'preact/hooks';
import type { JSX } from 'preact';
import { navigate } from '../router.js';
import { collection } from '../state/app.js';
import { emptyFilter, families, findPoses, library, thumbnail, type LibraryFilter } from '../state/library.js';
import { PoseCard } from './pose-card.js';

/** Browse the whole library; every card forks into the editor. */
export const LibraryPage = (): JSX.Element => {
  const [filter, setFilter] = useState<LibraryFilter>(emptyFilter);
  const patch = (value: Partial<LibraryFilter>): void => setFilter({ ...filter, ...value });

  const { own, bundled } = findPoses(filter, collection.myPoses.value);

  return (
    <div class="library">
      <input
        class="search"
        type="search"
        name="library-search"
        placeholder={`Search ${library().entries.length} poses - name, sanskrit, tag…`}
        value={filter.query}
        onInput={(e) => patch({ query: (e.target as HTMLInputElement).value })}
      />

      <div class="chips">
        <button class={`chip ${filter.family === null ? 'active' : ''}`} onClick={() => patch({ family: null })}>
          All
        </button>
        {families().map((f) => (
          <button key={f} class={`chip ${filter.family === f ? 'active' : ''}`} onClick={() => patch({ family: filter.family === f ? null : f })}>
            {f}
          </button>
        ))}
      </div>

      <div class="chips" style="margin-top:6px">
        {[1, 2, 3, 4, 5].map((d) => (
          <button
            key={d}
            class={`chip ${filter.difficulty === d ? 'active' : ''}`}
            onClick={() => patch({ difficulty: filter.difficulty === d ? null : d })}
            aria-label={`Difficulty ${d}`}
          >
            {'●'.repeat(d)}
          </button>
        ))}
      </div>

      {own.length > 0 && (
        <>
          <div class="section-h">
            <h2>My poses</h2>
            <span class="count">{own.length}</span>
          </div>
          <div class="pose-grid">
            {own.map(({ pose, saved }) => (
              <PoseCard key={saved.id} name={saved.name} sub="saved on this device" svg={thumbnail(pose)} onOpen={() => navigate({ page: 'my-pose', id: saved.id })} />
            ))}
          </div>
        </>
      )}

      <div class="section-h">
        <h2>Library</h2>
        <span class="count">{bundled.length} poses</span>
      </div>
      {bundled.length === 0 && own.length === 0 ? (
        <div class="empty">
          <span class="serif">Nothing matches</span>
          Try a different spelling, or clear the filters.
        </div>
      ) : (
        <div class="pose-grid">
          {bundled.map((e) => (
            <PoseCard
              key={e.pose.id}
              name={e.pose.name}
              sub={e.pose.sanskrit ?? ''}
              svg={thumbnail(e.pose)}
              onOpen={() => navigate({ page: 'pose', id: e.pose.id })}
            />
          ))}
        </div>
      )}
    </div>
  );
};
