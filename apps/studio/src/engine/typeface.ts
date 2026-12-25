import italic from '@franzenzenhofer/asanakit-engine/fonts/SourceSans3-It.ttf';
import medium from '@franzenzenhofer/asanakit-engine/fonts/SourceSans3-Medium.ttf';
import regular from '@franzenzenhofer/asanakit-engine/fonts/SourceSans3-Regular.ttf';
import semibold from '@franzenzenhofer/asanakit-engine/fonts/SourceSans3-Semibold.ttf';

export interface Face {
  readonly address: string;
  readonly weight: string;
  readonly style: 'normal' | 'italic';
}

/** The name `--family` asks for. */
export const FAMILY = 'Source Sans 3';

/**
 * Every face the Studio writes with, from the files the engine draws and measures sheets with. The engine's own list
 * has no Medium, because no picture asks for it, and the Studio needs no Bold.
 */
export const FACES: readonly Face[] = [
  { address: regular, weight: '400', style: 'normal' },
  { address: italic, weight: '400', style: 'italic' },
  { address: medium, weight: '500', style: 'normal' },
  { address: semibold, weight: '600', style: 'normal' },
];
