import bold from '@franzenzenhofer/asanakit-engine/fonts/SourceSans3-Bold.ttf?woff2';
import italic from '@franzenzenhofer/asanakit-engine/fonts/SourceSans3-It.ttf?woff2';
import medium from '@franzenzenhofer/asanakit-engine/fonts/SourceSans3-Medium.ttf?woff2';
import regular from '@franzenzenhofer/asanakit-engine/fonts/SourceSans3-Regular.ttf?woff2';
import semibold from '@franzenzenhofer/asanakit-engine/fonts/SourceSans3-Semibold.ttf?woff2';

export interface Face {
  readonly address: string;
  readonly weight: string;
  readonly style: 'normal' | 'italic';
}

/** The name `--family` asks for. */
export const FAMILY = 'Source Sans 3';

/** Every face the Studio writes with, from the files the engine draws and measures sheets with. No picture asks for Medium. */
export const FACES: readonly Face[] = [
  { address: regular, weight: '400', style: 'normal' },
  { address: italic, weight: '400', style: 'italic' },
  { address: medium, weight: '500', style: 'normal' },
  { address: semibold, weight: '600', style: 'normal' },
];

/** For the headings on the pages of a sheet and for nothing else, so a browser loads it with the first page that has one. */
export const PAGE_FACE: Face = { address: bold, weight: '700', style: 'normal' };
