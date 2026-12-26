/** Runs beside the page: a long sheet takes longer to lay out than the time between two letters somebody types. */
import type { SheetSpec } from '@franzenzenhofer/asanakit-engine';
import { layPages } from './paper-pages.js';

self.addEventListener('message', ({ data }: MessageEvent<SheetSpec>) => self.postMessage(layPages(data)));
