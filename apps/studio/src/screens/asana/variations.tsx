import type { JSX } from 'preact';
import type { Related } from '../../engine/variations.js';
import { formatRoute } from '../../router.js';
import { Figure } from '../../ui/figure.js';
import { Ground } from '../../ui/ground.js';
import { OWNER_WORDS } from '../words.js';

/** A row that scrolls by itself when it is longer than the page is wide. Without a variation there is no row. */
export const Variations = ({ asanas }: { readonly asanas: readonly Related[] }): JSX.Element | null => {
  if (asanas.length === 0) return null;
  return (
    <section class="asana-variations">
      <Ground />
      <h2>Variations</h2>
      <ul class="picture-row">
        {asanas.map(({ id, view, origin }) => (
          <li key={id}>
            <a class="picture variation" href={formatRoute({ page: 'asana', id })}>
              <Figure view={view} place="sample" caption="beside" sideKey />
              <span>{view.pose.name}</span>
              {origin !== 'library' && <span class="picture-note variation-note">{OWNER_WORDS[origin]}</span>}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
};
