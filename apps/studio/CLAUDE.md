# asanakit Studio

An app of Preact without a server. The work of a teacher is in the browser and nowhere else, so losing it is the worst bug there is. What the
app does and why is in `docs/concept/studio.md`.

| Folder in `src` | What it is responsible for |
|---|---|
| `src/engine` | the only folder that imports asanakit packages. What it needs and does not find is added to a package, not built here |
| `src/store` | the objects on this device, their versions, undo. `src/store/db.ts` alone knows IndexedDB |
| `src/remix` | the rules of copying, importing and pinning |
| `src/share` | links, files, pictures and backups |
| `src/ui`, `src/kit` | the building blocks, and a page that shows all of them |
| `src/screens` | one folder for each screen. Uses everything and is used only by `src/main.tsx` |
| `src/worker` | keeps the app on the device. Its address `/sw.js` never changes, because installed Studios look there for the next version |

- `src/router.ts` has every address. The Studio reads the links of its own form and no older ones.
- Every colour, size and duration is a token of `docs/design/tokens.css`. No `:hover` and no motion or theme preference;
  `tests/design-rules.test.ts` finds each breach.
- The build reads, checks and hashes the bundled poses, so a phone does not have to. `vite-plugin-library.ts` does it and is the one file
  that may import a package by its path.

## Run and test

```bash
npm run studio:dev                # serves the app, and the building blocks at /kit/
npm test -w apps/studio           # logic, in Node, with a build of the site in it
npm run test:browser              # everything that needs a page: *.browser.test.ts, then those of the repository
npm run test:webkit               # the building blocks and the ways of a teacher again, in the engine of every iPhone. Needs `npx playwright install webkit`
npm run compare -- main HEAD      # whether two commits show the same Studio, to the last pixel. Minutes; on Linux, or on a Mac with its display on
npm run kit:update                # after a change of a block on purpose, on the Fedora that runs the browser suite: its stored pictures in tests/pictures
npm run studio:build              # writes dist/studio, the folder that is deployed
```

The browser tests drive Chromium through Playwright. They need `npx playwright install chromium` once, and on a Mac a display
that is on: with the display off Chromium hangs.
They get the headers of `public/_headers`, as the live site sends them: no script, font or connection from elsewhere, and no `eval` or string as code.
The stored pictures of the blocks are taken on that one Fedora and compared there: another Linux may smooth the letters in another way, as Ubuntu does with
coloured edges, and then every picture with words differs.
They use the real storage of the browser. A test that needs no page is a Node test beside its source.
`tests/browser/engine.ts` says which engine a run has. In WebKit a mouse pulls where a finger would, and a copied text is read back from the page
and not from the clipboard, because Playwright can do neither there.
`tests/scenarios` goes the way of a teacher through the whole app, and `src/screens/access` checks every screen for keyboard and
screen reader. A new screen gets its line in the lists of `tests/browser/access`.
`npm run compare` goes through the same lists in both commits. Each is built in a folder of its own, and what differs is in `out/pictures`.
