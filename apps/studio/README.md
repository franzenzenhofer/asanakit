# asanakit Studio

The web app of [asanakit](../../README.md) for yoga teachers: **[asanakit.franzai.com](https://asanakit.franzai.com)**. It shows the bundled
asanas and sheets, changes them, prints them, saves them as PDF and shares them as a link or a file. It has no server: everything runs in the
browser, and the work of a teacher stays on the device.

It is a private workspace of this repository. It is deployed, never published to npm, and uses the packages only by their public names.

## Run it

From the root of the repository:

```bash
npm install
npm run studio:dev                # serves the Studio on this machine and prints its address
npm run studio:build              # writes the site into dist/studio
npm test -w apps/studio           # its tests in Node
npm run test:browser              # the tests that need Chromium, those of the Studio first
```

The browser tests need Chromium once: `npx playwright install chromium`. `npm run deploy` is for the maintainer. It builds the commit that is on
`main` and puts it on the live site.

The same deployment answers at `https://asanakit.lalo.li` too. That address is not for search engines: `public/_headers` gives everything there
`X-Robots-Tag: noindex, nofollow`. What a browser keeps belongs to one address, so work saved at the one is not at the other.

## Read more

- [The concept](../../docs/concept/studio.md): who it is for, what it does, and what was ruled out
- [The look](../../docs/design/look.md), [the flow and its words](../../docs/design/flow.md), and [how a figure and a page are drawn](../../docs/design/README.md)
- [How it is built](../../docs/roadmap/E9-studio-rebuild.md), ticket by ticket
