/**
 * Pictures of every state of the table of screens, as its window shows it and as a whole, and of the building blocks. Each at 390 and
 * 1280 px, into the folder PICTURES_TO.
 */
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { inject, it } from 'vitest';
import type { ScreenState } from '../browser/access/state.js';
import { TABLE } from '../browser/access/table.js';
import { LAPTOP, openForEachTest, page, PHONE } from '../browser/builder-tab.js';
import { blocksOn, openKit } from './kit.js';
import { pictureAtRest, showWhole, stopClock } from './still.js';

declare module 'vitest' {
  interface ProvidedContext {
    share: number;
    shares: number;
  }
}

const SIZES = { phone: PHONE, laptop: LAPTOP } as const;
type Device = keyof typeof SIZES;

const folder = process.env['PICTURES_TO'];
if (folder === undefined) throw new Error('PICTURES_TO has to name a folder. `npm run pictures:compare` does that.');

/** Two states with one name would be one picture, so the second one is refused. */
const keep = (name: string, picture: Buffer): Promise<void> => writeFile(join(folder, `${name.replace(/[^\w ,.'()-]/g, '_')}.png`), picture, { flag: 'wx' });

interface Shot {
  readonly name: string;
  readonly take: () => Promise<void>;
}

const shotOf = (on: string, { name, reach }: ScreenState, device: Device): Shot => ({
  name: `${on}, ${name}, ${device}`,
  take: async () => {
    await page.setViewportSize(SIZES[device]);
    await reach();
    await keep(`${on}, ${name}, ${device}`, await pictureAtRest(page));
    await showWhole(page);
    await keep(`${on}, ${name}, ${device}, whole`, await pictureAtRest(page));
  },
});

const kitOn = (device: Device): Shot => ({
  name: `kit, ${device}`,
  take: async () => {
    await page.setViewportSize(SIZES[device]);
    await openKit(page);
    for (const { name, place } of await blocksOn(page)) await keep(`kit, ${name}, ${device}`, await pictureAtRest(place));
  },
});

const shots: readonly Shot[] = [
  kitOn('phone'),
  kitOn('laptop'),
  ...Object.entries(TABLE).flatMap(([on, states]) => states.flatMap((state) =>
    (state.only === undefined ? ['phone', 'laptop'] as const : [state.only]).map((device) => shotOf(on, state, device)))),
];

openForEachTest(stopClock);

for (const { name, take } of shots.filter((_, i) => i % inject('shares') === inject('share'))) it(name, take);
