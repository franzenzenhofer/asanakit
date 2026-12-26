import type { JSX } from 'preact';
import { useMemo, useRef } from 'preact/hooks';
import { readyProps, type ReadyProp } from '../../engine/ready-props.js';
import { completePose } from '../../engine/work.js';
import { PictureButton } from '../../ui/picture-button.js';
import type { PanelProps } from './panel.js';
import { PROP_NAMES, PROP_NEEDS } from './words.js';

type Asana = PanelProps['state']['document'];

/**
 * Six props, each with its picture in this very asana. A tap puts one where the asana has a use for it, and the next tap takes it
 * away. One without a use shows the asana as it is and says what it needs, so that no picture moves under the finger.
 */
export const Props = ({ session, state: { document } }: PanelProps): JSX.Element => {
  const ready = useMemo(() => readyProps(document), [document]);
  const whole = useMemo(() => completePose(document), [document]);
  /** A hand that comes down from a block is laid down anew. Right after the block came, the asana before it is the better answer. */
  const added = useRef<{ readonly before: Asana; readonly after: Asana }>();
  const tap = ({ isThere, next }: ReadyProp): void => session.change((asana) => {
    if (next === undefined) return asana;
    if (isThere) return added.current?.after === asana ? added.current.before : next;
    added.current = { before: asana, after: next };
    return next;
  });
  return (
    <section class="choose-props" aria-label="Props">
      <h2>Props</h2>
      <ul class="picture-grid">
        {ready.map((prop) => (
          <li key={prop.type}>
            <PictureButton
              view={{ pose: prop.pose ?? whole }} name={PROP_NAMES[prop.type]} isChosen={prop.isThere}
              needs={prop.next === undefined ? PROP_NEEDS[prop.type] : undefined} onClick={() => tap(prop)}
            />
          </li>
        ))}
      </ul>
    </section>
  );
};
