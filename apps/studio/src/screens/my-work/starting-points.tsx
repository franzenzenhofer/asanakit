import type { JSX } from 'preact';
import { formatRoute } from '../../router.js';
import { Button } from '../../ui/button.js';

const HATHA = formatRoute({ page: 'sheet', id: 'hatha-beginner' });

/** For a teacher who has nothing here yet. */
export const StartingPoints = ({ onNewSheet }: { readonly onNewSheet: () => void }): JSX.Element => (
  <section>
    <p>Here you find every sheet and asana that you make or keep. Three ways to start:</p>
    <ul class="starting-points">
      <li><a class="page-link" href={HATHA}>Open the Hatha Beginner Flow</a></li>
      <li><Button kind="link" onClick={onNewSheet}>Make a sheet</Button></li>
      <li><a class="page-link" href={formatRoute({ page: 'import' })}>Open a file or link</a></li>
    </ul>
  </section>
);
