/** Runs beside the page: to find a fix can take longer than the time between two moves of a finger. */
import { checkBody, type BodyQuestion } from './body-check.js';

self.addEventListener('message', ({ data }: MessageEvent<BodyQuestion>) => self.postMessage(checkBody(data)));
