import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { brokenAddresses, byMoment, type Link, linksIn, readLinks, wrongInTree } from '../../scripts/readme-links.js';
import { readPackages } from '../../scripts/release-plan.js';

const root = fileURLToPath(new URL('../../', import.meta.url));

const ENGINE = '@franzenzenhofer/asanakit-engine';
const HERE = 'https://github.com/franzenzenhofer/asanakit';
const NPM = 'https://www.npmjs.com/package';

describe('the links of a text', () => {
  it('are those of Markdown, of HTML and the bare ones, each once', () => {
    const text = `[a](docs/a.md) [b](docs/b.md#part) ![c](c.png "A title") [![d](d.png)](https://d.example/x)
<img src="e.png"> <a href="https://f.example">f</a> See https://g.example/h. [a again](docs/a.md)`;
    const expected = ['docs/a.md', 'docs/b.md#part', 'c.png', 'd.png', 'https://d.example/x', 'e.png', 'https://f.example', 'https://g.example/h'];
    expect([...linksIn(text)].sort()).toEqual(expected.sort());
  });

  it('are not what stands in code', () => {
    expect(linksIn('```ts\nfetch("https://a.example"); x[0](b);\n```\n`https://c.example` and [`d`](d.md)')).toEqual(['d.md']);
  });
});

describe('the links that this tree can answer for', () => {
  let tree: string;
  const wrong = (readme: string, target: string): readonly string[] => wrongInTree(tree, [ENGINE], [{ readme, target }]);

  beforeEach(async () => {
    tree = await mkdtemp(join(tmpdir(), 'asanakit-links-'));
    await mkdir(join(tree, 'docs'));
    await writeFile(join(tree, 'docs/there.md'), '');
  });

  afterEach(() => rm(tree, { recursive: true }));

  it('lead to a file that is there, by a path or by its address on GitHub', () => {
    for (const target of ['docs/there.md', 'docs', 'docs/there.md#part', `${HERE}/blob/main/docs/there.md`, `${HERE}/tree/main/docs`]) {
      expect(wrong('README.md', target), target).toEqual([]);
    }
    for (const target of ['docs/gone.md', `${HERE}/blob/main/docs/gone.md`, 'https://raw.githubusercontent.com/franzenzenhofer/asanakit/main/gone.png']) {
      expect(wrong('README.md', target), target).toEqual([expect.stringMatching(/README\.md.*gone.*no such file/)]);
    }
  });

  it('begin at the folder of the README', () => {
    expect(wrong('docs/README.md', 'there.md')).toEqual([]);
    expect(wrong('docs/README.md', 'docs/there.md')).toHaveLength(1);
  });

  it('are whole addresses in the README of a package, because npm shows it without the repository', () => {
    expect(wrong('packages/engine/README.md', '../../docs/there.md')).toEqual([expect.stringMatching(/whole address/)]);
  });

  it('name a package that we publish when they lead to a page of our scope on npm', () => {
    expect(wrong('README.md', `${NPM}/${ENGINE}`)).toEqual([]);
    expect(wrong('README.md', `${NPM}/@franzenzenhofer/asanakit-engin`)).toEqual([expect.stringMatching(/no such package/)]);
  });
});

describe('the addresses to ask', () => {
  const link = (target: string): Link => ({ readme: 'README.md', target });

  it('are all but the pages of our packages before a release, and those pages after it, in the new version', () => {
    const links = ['docs/a.md', 'https://a.example/b#c', `${NPM}/pdfkit`, `${NPM}/${ENGINE}`].map(link);
    const { before, after } = byMoment(links, '1.0.0');
    expect(before.map(({ ask }) => ask)).toEqual(['https://a.example/b', 'https://registry.npmjs.org/pdfkit']);
    expect(after.map(({ ask }) => ask)).toEqual([`https://registry.npmjs.org/${ENGINE}/1.0.0`]);
  });
});

describe('asking', () => {
  let server: Server;
  let site: string;

  beforeAll(async () => {
    const places: Readonly<Record<string, string>> = { '/moved': '/there', '/lost': '/gone' };
    server = createServer(({ url = '' }, response) => {
      const location = places[url];
      if (location !== undefined) return void response.writeHead(302, { location }).end();
      response.writeHead(url === '/there' ? 200 : 404).end();
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    site = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(() => new Promise((resolve) => server.close(resolve)));

  const ask = (url: string): Promise<readonly string[]> => brokenAddresses([{ readme: 'README.md', target: url, ask: url }]);

  it('is content with 200, also behind a redirect', async () => {
    expect(await ask(`${site}/there`)).toEqual([]);
    expect(await ask(`${site}/moved`)).toEqual([]);
  });

  it('tells every other answer, and a server that is not there', async () => {
    expect(await ask(`${site}/gone`)).toEqual([expect.stringMatching(/README\.md.*\/gone.*404/)]);
    expect(await ask(`${site}/lost`)).toEqual([expect.stringMatching(/\/lost.*404/)]);
    // Port 9 takes no connection on any machine that runs this.
    expect(await ask('http://127.0.0.1:9/')).toEqual([expect.stringMatching(/127\.0\.0\.1:9.*no answer/)]);
  });
});

describe('the READMEs of this repository', () => {
  it('are one for the repository, for the Studio and for every package, and what they say of this tree is right', () => {
    const packages = readPackages(root).map(({ name }) => name);
    const links = readLinks(root);
    expect(new Set(links.map(({ readme }) => readme)).size).toBe(2 + packages.length);
    expect(wrongInTree(root, packages, links)).toEqual([]);
  });
});
