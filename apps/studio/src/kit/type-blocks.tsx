import { Fragment, type JSX } from 'preact';

const SAMPLES = [
  ['title', 'Title', 'Ashtanga Primary'],
  ['section', 'Section', 'Standing'],
  ['name', 'Name', 'Warrior II, hand on the hip'],
  ['sanskrit', 'Sanskrit', 'Utthita Trikoṇāsana, Vīrabhadrāsana, Śavāsana, Vṛkṣāsana'],
  ['cue', 'Cue', 'Bend the front knee until the shin is vertical.'],
  ['body', 'Text', 'For two people with sore wrists'],
  ['action', 'Command', 'Save'],
  ['label', 'Note', '5 breaths, 27 asanas'],
  ['soft', 'Hint', 'Tap an open dot. The hand moves there.'],
] as const;

/** Every size of the two typefaces. */
export const TypeBlocks = (): JSX.Element => (
  <section>
    <h2>Type</h2>
    <dl class="type-samples">
      {SAMPLES.map(([look, use, text]) => (
        <Fragment key={look}>
          <dt>{use}</dt>
          <dd class={`sample-${look}`}>{text}</dd>
        </Fragment>
      ))}
    </dl>
  </section>
);
