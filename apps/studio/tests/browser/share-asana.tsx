import { parsePose } from '@franzenzenhofer/asanakit-engine';
import { render } from 'preact';
import { ShareDialog } from '../../src/screens/share/share-dialog.js';
import { Figure } from '../../src/ui/figure.js';

/** The share dialog over an asana of the teacher, as a screen that shows one opens it. */
export const shareAsana = (text: string): void => {
  const pose = parsePose(text);
  const place = document.body.appendChild(document.createElement('div'));
  render(
    <ShareDialog name={pose.name} source={{ text }} onClose={() => render(null, place)}>
      <Figure view={{ pose }} place="tile" caption="beside" sideKey />
    </ShareDialog>,
    place,
  );
};
