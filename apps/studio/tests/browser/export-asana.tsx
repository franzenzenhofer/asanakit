import { parsePose } from '@franzenzenhofer/asanakit-engine';
import { render } from 'preact';
import { AsanaExport } from '../../src/screens/export/asana-export.js';
import { asanaPng, type Exported } from '../../src/share/export.js';

/** The files of an asana of the teacher, as the screen that shows it offers them. */
export const offerAsana = (text: string): void => {
  document.body.replaceChildren();
  render(<AsanaExport view={{ pose: parsePose(text), camera: 'left' }} source={{ text }} />, document.body);
};

/** A picture 60,000 pixels wide, which no browser can hold. */
export const hugePicture = (text: string): Promise<Exported> => asanaPng({ pose: parsePose(text) }, 100);
