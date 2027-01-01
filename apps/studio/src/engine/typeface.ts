import bold from '@franzenzenhofer/asanakit-engine/fonts/SourceSans3-Bold.ttf?woff2';
import italic from '@franzenzenhofer/asanakit-engine/fonts/SourceSans3-It.ttf?woff2';
import regular from '@franzenzenhofer/asanakit-engine/fonts/SourceSans3-Regular.ttf?woff2';
import semibold from '@franzenzenhofer/asanakit-engine/fonts/SourceSans3-Semibold.ttf?woff2';
import bookItalic from '../../fonts/EBGaramond-Italic.ttf?woff2';
import book from '../../fonts/EBGaramond-Regular.ttf?woff2';

export interface Face {
  readonly address: string;
  readonly family: string;
  readonly weight: string;
  readonly style: 'normal' | 'italic';
}

/** The name `--family` asks for. */
export const FAMILY = 'Source Sans 3';

/** The name `--book` asks for. Only the Studio writes with it: a picture has the one font of the engine. */
export const BOOK = 'EB Garamond';

/** Every face the Studio writes with. Those of the first family are the files the engine draws and measures sheets with. */
export const FACES: readonly Face[] = [
  { family: FAMILY, address: regular, weight: '400', style: 'normal' },
  { family: FAMILY, address: italic, weight: '400', style: 'italic' },
  { family: FAMILY, address: semibold, weight: '600', style: 'normal' },
  { family: BOOK, address: book, weight: '400', style: 'normal' },
  { family: BOOK, address: bookItalic, weight: '400', style: 'italic' },
];

/** For the headings on the pages of a sheet and for nothing else, so a browser loads it with the first page that has one. */
export const PAGE_FACE: Face = { family: FAMILY, address: bold, weight: '700', style: 'normal' };
