import type { JSX } from 'preact';
import type { FigureView } from '../../engine/render.js';
import type { Switch3d } from './view-3d.js';
import { WayFault } from './way-switch.js';
import { kindWords, muscleWords, partsOf, practiceLine, STATUS_3D, type Part } from './words.js';

type Pose = FigureView['pose'];

/** What the two tones on the body mean, and where somebody feels it. The stripes say it without a colour too. */
const MuscleKey = ({ pose }: { readonly pose: Pose }): JSX.Element => {
  const { working, stretching } = muscleWords(pose);
  return (
    <div class="card muscle-key">
      {working !== undefined && <p class="muscle-working"><span class="visually-hidden">Working: </span>{working}</p>}
      {stretching !== undefined && <p class="muscle-stretched"><span class="visually-hidden">Stretching: </span>{stretching}</p>}
    </div>
  );
};

interface AsanaCueProps {
  readonly pose: Pose;
  readonly isMuscled: boolean;
  readonly in3d: Switch3d;
}

/** One thing to say about the figure: the key of the muscles, what 3D is doing, or the first cue. */
export const AsanaCue = ({ pose, isMuscled, in3d }: AsanaCueProps): JSX.Element => {
  const { step } = in3d.state;
  const [cue] = pose.cues;
  return (
    <div class="asana-say">
      <p class="asana-hint" role="status">{STATUS_3D[step]}</p>
      <WayFault {...in3d} />
      {isMuscled && <MuscleKey pose={pose} />}
      {!isMuscled && step === 'off' && cue !== undefined && <p class="asana-cue">{cue}</p>}
    </div>
  );
};

const ReadingPart = ({ part: { title, lines } }: { readonly part: Part }): JSX.Element => (
  <>
    <h2>{title}</h2>
    {lines.map((line) => <p key={line}>{line}</p>)}
  </>
);

/** What else the asana says about itself. What it does not say has no place here. */
export const AsanaReading = ({ pose }: { readonly pose: Pose }): JSX.Element => {
  const facts = [kindWords(pose), practiceLine(pose)].filter((words) => words !== undefined && words !== '').join('. ');
  return (
    <section class="asana-reading" aria-label="How to do it">
      {pose.cues.slice(1).map((cue) => <p key={cue} class="asana-cue">{cue}</p>)}
      {facts !== '' && <p class="asana-facts">{facts}</p>}
      {partsOf(pose).map((part) => <ReadingPart key={part.title} part={part} />)}
    </section>
  );
};
