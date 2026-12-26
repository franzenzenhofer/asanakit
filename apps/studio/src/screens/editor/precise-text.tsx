import type { JSX } from 'preact';
import { useRef } from 'preact/hooks';
import { Button } from '../../ui/button.js';
import { showLine, SourceArea } from '../../ui/source-area.js';
import { countWords } from '../words.js';
import type { PanelProps } from './panel.js';
import { useAsanaText } from './use-asana-text.js';

const ABOUT = 'The whole asana, as a file has it. The figure follows as you type. Comments are not kept.';

const notYet = (count: number): string => `Not valid yet, ${countWords(count, 'problem')}. The figure stays as it is, and your text stays here while this page is open.`;

const BEHIND = 'The asana was changed after you typed this. When your text is valid, it takes the place of that change.';

/** The text of the asana, and everything that is wrong with it, each with the way to its line. */
export const PreciseText = (props: PanelProps): JSX.Element => {
  const { text, problems, isBehind, type, leave, drop } = useAsanaText(props);
  const area = useRef<HTMLTextAreaElement>(null);
  return (
    <div class="precise-part">
      <SourceArea
        label="YAML text" value={text} onInput={type} onLeave={leave} area={area} hint={ABOUT}
        {...(problems.length === 0 ? {} : { error: notYet(problems.length) })}
      />
      {problems.length > 0 && (
        <ul class="precise-problems" aria-label="What is wrong in the text">
          {problems.map(({ line, words }) => (
            <li key={words}>
              <p>{words}</p>
              {line !== undefined && <Button kind="quiet" onClick={() => area.current && showLine(area.current, line)}>Show line {line}</Button>}
            </li>
          ))}
        </ul>
      )}
      {isBehind && <p class="precise-hint">{BEHIND}</p>}
      {problems.length > 0 && <Button onClick={drop}>Back to the asana as it is</Button>}
    </div>
  );
};
