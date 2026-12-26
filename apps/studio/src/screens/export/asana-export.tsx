import type { JSX } from 'preact';
import type { FigureView } from '../../engine/render.js';
import type { Source } from '../../engine/work.js';
import { asanaPng, asanaSvg, documentFile } from '../../share/export.js';
import { FileList } from './file-list.js';

interface AsanaExportProps {
  /** The pictures show the asana as it is seen: from this angle, on this side and in this style. */
  readonly view: FigureView;
  /** The asana as the store or the library has it. */
  readonly source: Source;
}

/** The three files of an asana. For the dialog of a screen. */
export const AsanaExport = ({ view, source }: AsanaExportProps): JSX.Element => (
  <FileList
    offers={[
      { label: 'Save SVG', note: 'A picture of lines, sharp in every size', busyLabel: 'Preparing SVG', make: () => Promise.resolve(asanaSvg(view)) },
      { label: 'Save PNG', note: 'A picture for messages and documents', busyLabel: 'Preparing PNG', make: () => asanaPng(view) },
      { label: 'Save asana file', note: 'The asana itself as .pose.yaml, to keep or to open on another device', busyLabel: 'Preparing file', make: () => documentFile(source) },
    ]}
  />
);
