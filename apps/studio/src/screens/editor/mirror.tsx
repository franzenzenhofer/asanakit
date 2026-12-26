import type { JSX } from 'preact';
import { useMemo } from 'preact/hooks';
import { hasSides, mirrored } from '../../engine/ready-variations.js';
import { Button } from '../../ui/button.js';
import type { PanelProps } from './panel.js';
import { sideWords } from './words.js';

/** The other side of the asana. */
export const Mirror = ({ session, state: { document } }: PanelProps): JSX.Element => {
  const isSided = useMemo(() => hasSides(document), [document]);
  return (
    <section class="choose-mirror" aria-label="Mirror">
      <h2>Mirror</h2>
      <Button atLimit={!isSided} onClick={() => session.change(mirrored)}>Mirror left and right</Button>
      <p role="status">{sideWords({ isSided, shows: document.shows })}</p>
    </section>
  );
};
