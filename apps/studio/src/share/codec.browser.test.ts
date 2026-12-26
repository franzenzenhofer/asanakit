import { deflateSync } from 'node:zlib';
import type { Browser, JSHandle } from 'playwright';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { launch } from '../../tests/browser/chromium.js';
import { secureStudio } from '../../tests/browser/studio.js';
import { bundledSheets, ownVariation, sheetOfLongest, sheetOfOwn } from '../../tests/shared-documents.js';
import { poseText } from '../../tests/store-documents.js';
import type { Source } from '../engine/work.js';
import { packLink, readLink, type LinkReading, type PackedLink } from './codec.js';

const HOME = 'https://asanakit.franzai.com/';

let browser: Browser;
let codec: JSHandle<{ readonly packLink: typeof packLink; readonly readLink: typeof readLink }>;

beforeAll(async () => {
  browser = await launch();
  const page = await browser.newPage();
  await page.goto(secureStudio());
  // As text, because Vitest would turn an `import` in a function into one of its own, which no page knows.
  codec = await page.evaluateHandle(`import('/codec.js')`);
});

afterAll(() => browser.close());

const packInPage = (source: Source): Promise<PackedLink> => codec.evaluate((inPage, [given, home]) => inPage.packLink(given, home), [source, HOME] as const);

const readInPage = (link: string): Promise<LinkReading> => codec.evaluate((inPage, given) => inPage.readLink(given), link);

const linkIn = (packed: PackedLink): string => {
  if ('fault' in packed) throw new Error(packed.fault.code);
  return packed.link;
};

it('a link that was made in the browser opens in Node, and the other way round, with the same text', async () => {
  const sources = [...(await bundledSheets()).map(([, source]) => source), await ownVariation(), sheetOfLongest(60), sheetOfLongest(1000), sheetOfOwn(10)];
  for (const source of sources) {
    const [fromPage, fromNode] = [linkIn(await packInPage(source)), linkIn(await packLink(source, HOME))];
    const [inNode, inPage] = [await readLink(fromPage), await readInPage(fromNode)];
    expect(inNode).toHaveProperty('text');
    expect(inPage).toEqual(inNode);
    expect(await readInPage(fromPage)).toEqual(inNode);
  }
});

it('the browser refuses what Node refuses, for the same reason', async () => {
  const link = linkIn(await packLink({ text: poseText('tree', 'Tree') }, HOME));
  const around = (text: string): string => `${HOME}#/i/1.${deflateSync(text).toString('base64url')}`;
  const changed = Array.from({ length: link.length - link.indexOf('1.') - 2 }, (_, at) => link.length - 1 - at)
    .map((at) => `${link.slice(0, at)}${link[at] === 'A' ? 'B' : 'A'}${link.slice(at + 1)}`);
  const cut = Array.from({ length: 40 }, (_, less) => link.slice(0, -1 - less));
  for (const damaged of [...changed, ...cut, `${link}AAAA`, `${link}.`]) expect(await readInPage(damaged), damaged).toEqual({ fault: { code: 'damaged' } });
  expect(await readInPage(around('#'.repeat(5_000_000)))).toEqual({ fault: { code: 'too-large' } });
  expect(await readInPage(around('asanakit: 2\n'))).toEqual({ fault: { code: 'earlier' } });
  expect(await readInPage(`${HOME}#/s/q1YqzE`)).toEqual({ fault: { code: 'other-form' } });
  expect(await packInPage(sheetOfOwn(60))).toEqual({ fault: { code: 'too-long' } });
});
