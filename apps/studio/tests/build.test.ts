import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { create, type Font } from 'fontkit';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { decompress } from 'wawoff2';
import { files as libraryFiles } from '@franzenzenhofer/asanakit-library';
import { getRevision } from '@franzenzenhofer/asanakit-library/node';
import { revisionPath } from '@franzenzenhofer/asanakit-library/revisions';
import { buildWholeLibrary, contentHash } from '@franzenzenhofer/asanakit-engine';
import { resolveBreakpoints } from '../postcss-breakpoints.js';
import { buildSite, STUDIO, type BuiltStudio } from './built-studio.js';
import { headersByAddress, SITE_HEADERS } from './site-headers.js';
import { firstVisitOf, keptOf, listOf, sumOf } from './download.js';

const { poses, sheets } = buildWholeLibrary(libraryFiles, 'the bundled library');
const { resolve } = createRequire(import.meta.url);

let site: BuiltStudio;
let page: string;
let scripts: string;

beforeAll(async () => {
  site = await buildSite();
  page = await site.text('index.html');
  scripts = await site.all('.js');
}, 120_000);

afterAll(() => site.discard());

describe('the built Studio', () => {
  it('has one page, and leaves that of the building blocks at home', async () => {
    const words = 'Building blocks';
    expect(await readFile(join(STUDIO, 'src/kit/main.tsx'), 'utf8')).toContain(words);
    expect(site.files.filter((name) => name.endsWith('.html')).sort()).toEqual(['404.html', 'index.html']);
    expect(scripts).toContain('Page not found');
    expect(scripts).not.toContain(words);
  });

  it('loads scripts and styles only from addresses with a content hash', () => {
    const loaded = [...page.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g)].map((match) => match[1] ?? '');
    expect(loaded).toHaveLength(2);
    expect(loaded.filter((address) => !/^\/assets\/.+-[\w-]{8}\.(?:js|css)$/.test(address))).toEqual([]);
  });

  it('carries every pose and sheet that Node loads', () => {
    expect(libraryFiles).toHaveLength(poses.size + sheets.size);
    expect([...poses.keys(), ...sheets.keys()].filter((id) => !scripts.includes(id))).toEqual([]);
  });

  it('brings no physics engine: the Studio draws every pose as authored', () => {
    expect(site.names.filter((name) => /rapier|physics|\.wasm$/i.test(name))).toEqual([]);
    expect(scripts).not.toMatch(/rapier/i);
  });

  it('changes its layout at the widths of the design and for a printer, its greys for forced colours, and nothing for anything else', async () => {
    const queries = new Set((await site.all('.css')).match(/@media[^{]*/g));
    expect([...queries].sort()).toEqual(
      ['@media print', '@media(forced-colors:active)', '@media(min-width:1200px)', '@media(min-width:1560px)', '@media(min-width:900px)']);
  });

  it('can be put on the home screen, in the colour of the paper', async () => {
    expect(page).toContain('<link rel="manifest" href="/manifest.webmanifest">');
    expect(JSON.parse(await site.text('manifest.webmanifest'))).toMatchObject({
      name: 'asanakit Studio', display: 'standalone', start_url: '/', scope: '/', theme_color: '#fcfbf7', background_color: '#fcfbf7',
    });
    expect(page).toContain('<meta name="theme-color" content="#fcfbf7" />');
  });

  // At this address an installed Studio looks for its next version. So it must never change.
  it('keeps every file of the app for the time without a connection, by a worker at /sw.js', async () => {
    const kept = [...(await site.text('sw.js')).matchAll(/url:"([^"]+)"|"url":"([^"]+)"/g)].map(([, short, long]) => short ?? long);
    const ofTheSite = /^(schema|revisions)\/|^(404\.html|404\.css|robots\.txt|sitemap\.xml|llms\.txt|link-preview\.png|sw\.js)$/;
    expect(kept.sort()).toEqual(site.files.filter((name) => name.includes('.') && !ofTheSite.test(name)).sort());
  });
});

/** A little above what it is, in KB. Whoever has a reason for more raises the number in the same commit, and says there what it is for. */
const MOST_AT_FIRST = 960;
const MOST_KEPT = 6000;

describe('its size', () => {
  it('of a first visit, until the first screen is there, stays under its limit', async () => {
    const sizes = await firstVisitOf(site);
    expect(sizes.size).toBe(7);
    expect(sumOf(sizes), listOf(sizes)).toBeLessThan(MOST_AT_FIRST);
  });

  it('on the device stays under its limit', async () => {
    const sizes = await keptOf(site);
    expect(sumOf(sizes), listOf(sizes)).toBeLessThan(MOST_KEPT);
  });
});

describe('its typeface', () => {
  const faces = (ending: string): string[] => site.names.filter((name) => name.startsWith('SourceSans3-') && name.endsWith(ending));

  it('comes as WOFF2 for the screen, and as TTF for the four faces of a PDF', () => {
    expect(faces('.woff2')).toHaveLength(5);
    expect(faces('.ttf')).toHaveLength(4);
  });

  it('has on the screen every letter of the files in packages/engine/fonts, in the same shape and width', async () => {
    const drawn = (font: Font): string[] =>
      Array.from({ length: font.numGlyphs }, (_, index) => font.getGlyph(index)).map((glyph) => `${glyph?.advanceWidth} ${glyph?.path.toSVG()}`);
    for (const name of faces('.woff2')) {
      const file = resolve(`@franzenzenhofer/asanakit-engine/fonts/${name.replace(/-[\w-]{8}\.woff2$/, '.ttf')}`);
      const source = create(await readFile(file)) as Font;
      const shown = create(Buffer.from(await decompress(await site.read(`assets/${name}`)))) as Font;
      expect([shown.postscriptName, shown.version, shown.copyright]).toEqual([source.postscriptName, source.version, source.copyright]);
      expect(shown.characterSet).toEqual(source.characterSet);
      expect(drawn(shown), name).toEqual(drawn(source));
    }
  }, 60_000);
});

describe('what the page says about itself', () => {
  const ADDRESS = 'https://asanakit.franzai.com/';
  const content = (name: string): string | undefined => new RegExp(`<meta (?:name|property)="${name}" content="([^"]+)"`).exec(page)?.[1];

  it('states the numbers of asanas and sheets that ship, and so does llms.txt', async () => {
    const numbers = `${poses.size} asanas and ${sheets.size} ready sheets`;
    const llms = await site.text('llms.txt');
    expect(content('description')).toContain(numbers);
    expect(llms).toContain(numbers);
    expect(page + llms).not.toContain('{{');
  });

  it.each(['index.html', 'llms.txt'])('takes them from the data: %s holds none typed by hand', async (name) => {
    expect(await readFile(join(STUDIO, 'src', name), 'utf8')).not.toMatch(/\d+ (asanas|ready sheets)/);
  });

  it('has a title and one address, which the files for search engines name too', async () => {
    expect(page).toContain('<title>asanakit Studio</title>');
    expect(page).toContain(`<link rel="canonical" href="${ADDRESS}" />`);
    expect(content('og:url')).toBe(ADDRESS);
    expect(await site.text('sitemap.xml')).toContain(`<loc>${ADDRESS}</loc>`);
    expect(await site.text('robots.txt')).toContain(`Sitemap: ${ADDRESS}sitemap.xml`);
  });

  // Cloudflare Pages reads this file and does not serve it. A crawler must be able to read the header, so robots.txt lets it in.
  it('asks search engines to leave out its second address, asanakit.lalo.li, and only that one', async () => {
    const asked = [...headersByAddress()].filter(([, headers]) => 'X-Robots-Tag' in headers);
    expect(asked).toEqual([['https://asanakit.lalo.li/*', { 'X-Robots-Tag': 'noindex, nofollow' }]]);
    expect(await site.text('robots.txt')).toContain('Allow: /');
    expect(page).not.toContain('noindex');
  });

  it('lets nothing run or load that is not its own', async () => {
    const rules = SITE_HEADERS['Content-Security-Policy']?.split('; ') ?? [];
    expect(rules).toEqual(expect.arrayContaining(["default-src 'none'", "script-src 'self'", "style-src 'self'", "object-src 'none'", "base-uri 'none'", "frame-ancestors 'none'"]));
    expect(rules.join()).not.toMatch(/unsafe|https?:|\*/);
    expect(`${page}${await site.text('404.html')}`).not.toMatch(/<style|<script(?![^>]*src=)| style=| on\w+=/);
  });

  it('has icons, and a picture for a message with its link', () => {
    expect([...page.matchAll(/<link rel="(?:apple-touch-)?icon" href="([^"]+)"/g)].map(([, icon]) => icon)).toEqual(['/favicon.svg', '/icon-192.png']);
    expect(content('og:image')).toBe(`${ADDRESS}link-preview.png`);
    expect(site.files).toEqual(expect.arrayContaining(['link-preview.png', 'favicon.svg', 'icon-192.png', 'icon-512.png']));
  });
});

describe('the files for other programs', () => {
  it('are the four schemas, at the path that is their address', () => {
    expect(site.files.filter((name) => name.startsWith('schema/')).sort()).toEqual(
      ['backup-v4.json', 'collection-v4.json', 'pose-v4.json', 'sheet-v4.json'].map((name) => `schema/${name}`),
    );
  });

  // Without this file Cloudflare Pages answers every address that holds nothing with the page of the app and 200: also one of
  // a script that a deploy has replaced, and a browser would keep that page as the script.
  it('come with a page for an address that holds nothing', async () => {
    expect(await site.text('404.html')).toContain('Nothing at this address');
  });

  // A sheet asks for the one drawing it was made with.
  it('are every version of a pose too, each in a file of its own', async () => {
    for (const pose of poses.values()) {
      const hash = await contentHash(pose);
      expect(await site.text(revisionPath(hash)), pose.id).toBe(await getRevision(hash));
    }
    expect(site.files.filter((name) => name.startsWith('revisions/') && !/^revisions\/[0-9a-f]{64}\.pose\.json$/.test(name))).toEqual([]);
  });
});

describe('the name of a width in a media query', () => {
  it('becomes the width that the tokens give it', () => {
    expect(resolveBreakpoints('(min-width: var(--bp-laptop))')).toBe('(min-width: 900px)');
  });

  it('stops the build when the tokens do not have it', () => {
    expect(() => resolveBreakpoints('(min-width: var(--bp-watch))')).toThrow('no breakpoint --bp-watch');
  });
});
