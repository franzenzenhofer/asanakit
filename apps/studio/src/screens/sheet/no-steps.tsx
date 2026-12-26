import type { JSX } from 'preact';
import { goTo } from '../../router.js';
import { Button } from '../../ui/button.js';
import type { OpenSheet } from './load-sheet.js';

interface NoStepsProps extends Pick<OpenSheet, 'origin'> {
  readonly words: string;
  readonly id: string;
}

/** For a sheet that has nothing in it. Its owner can begin at once; one that was received stays as it came. */
export const NoSteps = ({ words, origin, id }: NoStepsProps): JSX.Element => (
  <>
    <p>{words}</p>
    {origin === 'made-here' && <Button onClick={() => goTo({ page: 'sheet-add', id })}>Add asanas</Button>}
  </>
);
