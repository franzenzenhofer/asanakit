import type { JSX } from 'preact';
import { useMemo, useState } from 'preact/hooks';
import { angleOf, anglesFor, cameraAt, type Angle } from '../../engine/angles.js';
import { isDrawnWrong } from '../../engine/drawing-check.js';
import { Figure } from '../../ui/figure.js';
import { MessagePlace } from '../../ui/message.js';
import { Segmented } from '../../ui/segmented.js';
import type { OpenAsana } from './open-asana.js';
import { DRAWN_WRONG, kindWords, partsOf, practiceLine, type Part } from './words.js';

/** The large figure, and from where it is seen. It begins as the asana is meant to be seen. */
export const Stage = ({ asana: { origin, view } }: { readonly asana: OpenAsana }): JSX.Element => {
  const { pose, pose: { camera } } = view;
  const [chosen, setChosen] = useState<Angle>();
  const isWrong = useMemo(() => origin === 'library' && isDrawnWrong(pose), [origin, pose]);
  // Another tab can change the asana, and its own view goes with that.
  const angles = anglesFor(camera);
  const angle = angles.some(({ value }) => value === chosen) && chosen !== undefined ? chosen : angleOf(camera);
  return (
    <section class="asana-stage" aria-label="Figure">
      {isWrong && <MessagePlace message={{ text: DRAWN_WRONG, tone: 'error', actions: [] }} />}
      <Figure view={{ ...view, camera: cameraAt(angle, camera) }} place="stage" caption="beside" sideKey />
      <Segmented label="Seen from" choices={angles} chosen={angle} onChoose={setChosen} />
    </section>
  );
};

const ReadingPart = ({ part: { title, lines } }: { readonly part: Part }): JSX.Element => (
  <>
    <h2>{title}</h2>
    {lines.map((line) => <p key={line}>{line}</p>)}
  </>
);

/** Facts and cues. What the asana does not say has no place here. */
export const Reading = ({ pose }: { readonly pose: OpenAsana['view']['pose'] }): JSX.Element => {
  const [kind, practice] = [kindWords(pose), practiceLine(pose)];
  return (
    <section class="asana-reading" aria-label="How to do it">
      {kind !== undefined && <h2>{kind}</h2>}
      {practice !== '' && <p>{practice}</p>}
      {pose.cues.map((cue) => <p key={cue}>{cue}</p>)}
      {partsOf(pose).map((part) => <ReadingPart key={part.title} part={part} />)}
    </section>
  );
};
