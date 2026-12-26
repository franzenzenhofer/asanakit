import type { JSX } from 'preact';
import { useMemo } from 'preact/hooks';
import { looksLike, readyVariations, takeVariation, type ReadyVariation } from '../../engine/ready-variations.js';
import { completePose } from '../../engine/work.js';
import { MessagePlace } from '../../ui/message.js';
import { PictureButton } from '../../ui/picture-button.js';
import { relatedOf, useOwnAsanas } from '../library/own-asanas.js';
import { OWNER_WORDS } from '../words.js';
import type { PanelProps } from './panel.js';
import { NO_OWN_VARIATIONS } from './words.js';

const noteOf = ({ isOriginal, origin }: ReadyVariation): string | undefined => {
  if (isOriginal) return 'Original';
  return origin === 'library' ? undefined : OWNER_WORDS[origin];
};

/** The original and what else was made from it. One tap gives the asana the figure of another one. An asana that stands alone has no such row. */
export const TakeVariation = ({ session, state: { document } }: PanelProps): JSX.Element => {
  const { asanas, isClosed, retry } = useOwnAsanas();
  const ready = useMemo(() => readyVariations({ id: document.id, base: session.base, own: relatedOf(asanas) }), [document.id, session, asanas]);
  const whole = useMemo(() => completePose(document), [document]);
  const take = (chosen: ReadyVariation): void =>
    session.change((asana) => takeVariation(asana, chosen.view.pose, ready.map(({ view }) => view.pose)));
  return (
    <>
      {ready.length > 0 && (
        <section class="choose-variations" aria-label="Ready variations">
          <h2>Ready variations</h2>
          <ul class="picture-row">
            {ready.map((variation) => {
              const isChosen = looksLike(whole, variation.view.pose);
              return (
                <li key={variation.isOriginal ? 'original' : variation.id}>
                  <PictureButton
                    view={variation.view} name={variation.view.pose.name} note={noteOf(variation)} isChosen={isChosen}
                    onClick={() => { if (!isChosen) take(variation); }}
                  />
                </li>
              );
            })}
          </ul>
        </section>
      )}
      <MessagePlace message={isClosed ? { text: NO_OWN_VARIATIONS, tone: 'error', actions: [{ label: 'Retry', run: retry }] } : undefined} />
    </>
  );
};
