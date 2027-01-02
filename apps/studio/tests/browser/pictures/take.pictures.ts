/**
 * Pictures of every state of the table of screens, as its window shows it and as a whole, and of the building blocks. Each at 390 and
 * 1280 px, into the folder PICTURES_TO.
 */
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { inject, it } from 'vitest';
import type { ScreenState } from '../access/state.js';
import { TABLE } from '../access/table.js';
import { LAPTOP, openForEachTest, page, PHONE } from '../builder-tab.js';
import { blocksOn, openKit } from './kit.js';
import { pictureAtRest, showWhole, STILL } from './still.js';

declare module 'vitest' {
  interface ProvidedContext {
    share: number;
    shares: number;
  }
}

const SIZES = { phone: PHONE, laptop: LAPTOP } as const;
type Device = keyof typeof SIZES;

const folder = process.env['PICTURES_TO'];
if (folder === undefined) throw new Error('PICTURES_TO has to name a folder. `npm run compare` does that.');

const fileOf = (name: string): string => name.replace(/[^\w ,.'()-]/g, '_');

/** Two states with one name would be one picture, so the second one is refused. */
const keep = (name: string, picture: Buffer): Promise<void> => writeFile(join(folder, `${fileOf(name)}.png`), picture, { flag: 'wx' });

interface Shot {
  readonly name: string;
  /** Whether a picture with this name is one of it. */
  readonly makes: (picture: string) => boolean;
  readonly take: () => Promise<void>;
}

const shotOf = (on: string, { name, reach }: ScreenState, device: Device): Shot => ({
  name: `${on}, ${name}, ${device}`,
  makes: (picture) => [`${on}, ${name}, ${device}`, `${on}, ${name}, ${device}, whole`].some((own) => fileOf(own) === picture),
  take: async () => {
    await page.setViewportSize(SIZES[device]);
    await reach();
    await keep(`${on}, ${name}, ${device}`, await pictureAtRest(page));
    if (await showWhole(page)) await keep(`${on}, ${name}, ${device}, whole`, await pictureAtRest(page));
  },
});

const kitOn = (device: Device): Shot => ({
  name: `kit, ${device}`,
  makes: (picture) => picture.startsWith('kit, ') && picture.endsWith(`, ${device}`),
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

/** The names of the pictures that are wanted again. Without it all of them. */
const only = process.env['PICTURES_ONLY'] === undefined ? undefined : JSON.parse(process.env['PICTURES_ONLY']) as readonly string[];
const wanted = shots.filter(({ makes }) => only === undefined || only.some(makes));

openForEachTest(STILL);

for (const { name, take } of wanted.filter((_, i) => i % inject('shares') === inject('share'))) it(name, take);
