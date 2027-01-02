import type { JSX } from 'preact';
import { anglesFor, lookFrom } from '../../engine/angles.js';
import type { FigureView } from '../../engine/render.js';
import type { Source } from '../../engine/work.js';
import { goTo } from '../../router.js';
import { Button } from '../../ui/button.js';
import { Segmented } from '../../ui/segmented.js';
import { EarlierLink } from '../origin/earlier-versions.js';
import { StyleSwitch } from './style-switch.js';
import type { Viewing } from './use-views.js';

interface AsanaMoreProps extends Pick<Viewing, 'views' | 'setLook'> {
  readonly id: string;
  /** The asana on the side that is shown. */
  readonly view: FigureView;
  readonly source: Source;
}

/** What is wanted now and then: every angle, every style, the files, and what the asana was before. */
export const AsanaMore = ({ id, view, source, views: { look }, setLook }: AsanaMoreProps): JSX.Element => {
  const { camera } = view.pose;
  return (
    <section class="asana-more">
      <h2>More</h2>
      <Segmented label="Seen from" choices={anglesFor(camera, look.turned)} chosen={lookFrom(camera, look).value} onChoose={(angle) => setLook((before) => ({ ...before, angle }))} />
      <StyleSwitch view={view} />
      <div class="asana-links">
        <Button kind="link" onClick={() => goTo({ page: 'asana-export', id })}>Download</Button>
        <EarlierLink kind="pose" source={source} />
      </div>
    </section>
  );
};
