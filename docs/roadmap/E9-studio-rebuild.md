# E9 - Studio rebuild

Goal: the web app described in `docs/concept/studio.md`, built on the public exports of the packages only:
a yoga teacher opens an asana or a whole sheet, changes it, prints it, and hands it to a colleague who can
change it again.

Why a rebuild and not a refactor: the audit of today's app found one sheet in memory that is never saved,
ids that follow names and overwrite each other, no way to combine two sheets, storage in `localStorage`
without versions, and engine logic inside the app. The concept changes the information architecture (two
places, Library and My work, instead of tabs for one open document), so the screens are new. What is kept:
the hash router, the share codec idea, upload and download helpers, undo history, the 2D hit targets.

The tickets below come from section 11 of the concept, written by Opus and reviewed by the lead. Each
ticket names the concept sections to read first: they hold the why and the exact behaviour. The engine
capabilities a ticket needs are given as roadmap ticket ids, with the concept's requirement numbers (R1 to
R30, concept section 7) in brackets.

Rules for this epic:
- Paths are inside `apps/studio/src` unless they start with another folder.
- The app imports asanakit packages only inside `apps/studio/src/engine/`; a boundary test enforces it.
- Runtime dependencies of the app: `preact`, `@preact/signals`, the asanakit packages. Any further one needs
  a written reason in the commit.
- The look is the design in `docs/design/`: `README.md` (the design system, read it before any screen),
  `tokens.css` (the one source of every colour, size and duration; the app imports it, it does not copy
  values) and `mockups/` (one image per screen, made by Codex gpt-6.3-astra with image generation). Where
  a mockup image and the written design system differ, the written system wins. Every screen ticket ends
  with a headless-browser screenshot at 390 px and 1280 px width, looked at next to its mockup.
- The figure on every screen is drawn by the engine, by default in the traditional hand-drawn style
  (`stick`); the figures inside the mockup images are illustrations of that, never a target to imitate.
- Light design only, no text below 16px, no `:hover` styles, links black and underlined, no
  `prefers-reduced-motion` handling. `apps/studio/tests/design-rules.test.ts` keeps it so, and refuses every colour,
  size and duration that is not a token, and every style outside `styles/`.
- Build a screen from the blocks in `ui/`. `npm run studio:dev` shows them in all states at `/kit/`; no build has that page.
- A dialog that the teacher opens gets an address in `router.ts`, as Share has. Then the back button closes it; the
  dialog itself knows nothing of the history.
- Tests use real browser storage and real pose data. No mocks.
- The app before stayed live until E9-44 switched over. No legacy (owner's order, 2026-12-25): the new app does
  not read the old app's storage keys and does not open the old link forms `#/p/` and `#/s/`. There is no
  `legacy` module. The new app imports format 3 files like any other file.
- Keep the Cloudflare Pages project `asanakit` and the origin `asanakit.franzai.com`.
- A "browser test" of a ticket is a file `x.browser.test.ts` next to its source. `npm run test:browser` runs all of them in
  headless Chromium: Vitest is the runner and Playwright drives the browser, so there is no second test runner. The new
  Studio is built and served once for the run. `tests/browser/chromium.ts` gives the browser, `studio.ts` beside it the
  address and a limit for the storage; a test that calls a module inside the page adds it to `MODULES` in `tests/browser/setup.ts`. What needs no
  browser is tested in `x.test.ts`. CI runs the command on every push. It is not part of `npm run verify`, because a
  headless browser hangs on a Mac whose display is off. Without the browser the run fails: `npx playwright install
  --only-shell chromium` brings it.

Read `README.md` in this folder first.

Can run in parallel after E9-13 and E9-24: E9-14 to E9-22 (editor), E9-25 to E9-30 (builder), E9-31 to
E9-34 (sharing). Their files are disjoint except the small shared entries in `remix/`.

## Part: Foundation

### E9-01 New app frame
- Goal: Library and My work navigation, routes for every screen, folders as in section 9.
- Read first: concept sections 5 and 9.
- Files: `main.tsx`, `router.ts`, `ui/shell.tsx`, `ui/navigation.tsx`, `ui/brand-mark.tsx`, `screens/screen.tsx`,
  `styles/frame.css`, `engine/fonts.css`, `index.html`; the rules in `.dependency-cruiser.cjs`.
- Until E9-44 it grew beside the app that was live then, with a config, a page and a folder of its own.
- Every page has its address, its title and its place in one table in `router.ts`. An address no page has shows "Page not
  found", never another screen. Until its ticket is done a page shows its title. The folders `store/`, `remix/` and
  `share/` come with their first file.
- Proof: unit test for each route; boundary test fails on an import of asanakit outside `engine/` or of an engine source path.
- Depends on: E2 complete. Size: M.

### E9-02 Design tokens and building blocks
- Goal: The tokens of `docs/design/tokens.css` and the components of `docs/design/README.md`: button, chip,
  dialog, segmented switch, stepper, message with Undo.
- Read first: `docs/design/README.md`; concept sections 5 and 9.
- Files: `ui/`, `styles/`, `kit/`, `engine/typeface.ts`, `tests/design-rules.ts`; `scripts/typeface-notice.ts`.
- The Medium of the titles is a file in `packages/engine/fonts`, but not in the engine's `FONT.faces`: no picture asks for
  it. `engine/typeface.ts` lists the faces of the Studio. They are loaded by script, not by `@font-face`, because a face
  of a style sheet that failed once can never be loaded again, and the notice has a Retry.
- Proof: a test scans the CSS for font sizes below 16px, `:hover` and dark backgrounds; the dialog closes with Escape and returns focus.
- Depends on: E9-01. Size: M.

### E9-03 Object store
- Goal: IndexedDB records with YAML text, hash, earlier hashes, dates, origin status.
- Read first: concept sections 5 and 9.
- Files: `store/db.ts` (IndexedDB), `store/record.ts` (what a record holds and when it is unreadable), `store/change.ts`
  (what a change is, and what is refused before the store is asked), `store/faults.ts` (what went wrong, as data),
  `store/objects.ts` (the store), `engine/documents.ts` (reading), `engine/identity.ts` (the hash, and the base of a variation),
  `engine/library-text.ts` (the file of a bundled asana); only `engine/` imports asanakit.
  For the first browser tests: `playwright` as a dev dependency, `vitest.browser.config.ts`, `tests/browser/`, the step in CI.
- One call `change([...])` adds, replaces and removes, all in one transaction or not at all. A replacement or removal
  brings the object as it was read, and is refused when the store holds another text by now. The text decides and not the
  hash, because the hash leaves out `by`, `derivedFrom` and `x-` keys.
- The key is kind and id, as in `backup.earlier` of the format. An unreadable record stays in its place, so nothing has to
  be set aside and no room is needed for it; its id counts as taken.
- A sheet that names an asana it neither carries nor pins is not stored: it has no hash. A page without Web Crypto (not https) cannot
  open the store at all.
- A variation is stored together with the text of its base, in exactly the version that `extends.hash` names. So changing
  or deleting the original needs no check and harms no variation, and its hash stays what it was. When it is written, the
  base is looked for by id and hash: what the caller hands over, the base it had before, the same call of `change`, the own
  asanas, the library. The library is loaded only when all others fail (`library-failed` when it cannot be). Without the exact
  base the text is refused: `base-missing`, `base-changed` with both hashes, `base-is-variation`, `base-not-pinned`.
- A sheet is stored as it is written (E3-14): a variation in it stays a variation, a pin stays a pin. The bases of its
  variations are found in the same way, after the sheet itself, and kept in the field `bases`, every text once. A pin needs
  its hash, or the sheet is refused with `pose-not-pinned`; whether somebody has that version is not asked, because
  finding an old drawing of the library is E6-18. This holds for every entry of the list, also one that no step names at the
  moment, so that taking a step out and putting it back loses nothing.
- A collection is stored like an asana and a sheet, with the kind `collection` (E9-42).
- The database has one version, with the stores `objects`, `versions` (E9-05) and `deleted` (E9-11). A ticket that needs another one (settings in
  E9-45) adds it to version 1 as long as nothing is deployed; a database made before by a developer is then cleared by hand.
- Found in the review of E2, all shown in the app of before E9, each needs a test here: (a) two tabs: a tab with an old
  copy open must not save over another document that got the same id after a delete; (b) one entry that cannot be read
  must not block deleting a healthy one when the storage is full; (c) an unreadable entry that cannot be set aside for
  lack of space is named to the user and is part of the backup, never left out silently.
- Proof: `npm run test:browser`: 200 objects are the same after a reload and after the browser was closed; an unreadable
  record is reported and the rest load; two tabs, full storage, and a page the browser does not trust; a variation of a library
  asana and one of an own asana are the same after a reload, also when the own one was changed and deleted.
- Depends on: E9-01; engine: E3-04 (R1), E2-12 (R2), E3-11 (R5). Size: M.

### E9-05 Editing session
- Goal: Autosave, undo and redo per gesture, last 20 versions, copy on first change of a read-only object.
- Read first: concept sections 5 and 9.
- Files: `store/session.ts` (the session), `store/history.ts` (the steps, pure data), `store/versions.ts` (the last 20),
  `remix/copy.ts` (new id, name and form of a copy), `engine/work.ts` (a stored text as a whole document, and back),
  `engine/drawable-sheet.ts` (a sheet with every asana whole), `engine/library.ts` (`librarySheet`).
- How a screen uses it:
  `const session = await openSession(store, 'pose', object)`, with a stored object, or `{ text, base? }` of the library,
  which for a bundled sheet is `librarySheet(id)`: its file has no hashes, and there every asana gets one;
  `session.change((pose) => reduce(pose, action))` is one step; between `beginGesture()` and `endGesture()` all changes are one
  step, and the edit gets the document of the start as its second argument, so a pull is worked out from there every time;
  `undo()`, `redo()`, `state` and `subscribe(listener)` for drawing; `save()` for Retry and before sharing or exporting;
  `close()` for Done. When the answer of `close()` is not `saved`, the screen stays: the work is nowhere else.
- An edit takes the document it is given and never one the screen kept, because its id can change (see `moved` below).
- A sheet stays in a session as it is written: whole asanas, pins and variations. To draw it, a screen asks
  `drawableSheet(state.document, session.bases)`: the same sheet with every asana whole, ready for `layoutSheet`, or the fault
  that says what is missing. A pin counts only when the library has exactly that drawing; older ones come with E6-18 and E9-36.
- An edit that puts a variation into a sheet hands the text of its base over: `session.change(edit, [base])`. For an own variation
  that is `base` of its record; the original may be gone. The session keeps every base it has seen, so an undo that brings a
  variation back can always be stored. For a variation of a bundled asana the store and `drawableSheet` find the base themselves.
- A copy names its parent by the hash. It is worked out again from the text and the bases with the function the store uses, so
  one way serves a stored sheet, one of the library and one that was received. The copy keeps pins and variations as they are.
- An asana is always whole in a session, also when it is stored as a variation. What differs from the base is worked out when it
  is written. An undo of everything writes the text that was opened, letter by letter.
- Stored when the hands have rested for 300 ms, and at once when the page is hidden. Nothing is serialised or hashed while a
  finger moves. One write at a time, and the last state wins.
- A read-only object: the session works on a copy in memory from the start, and the first change stores it. An undo back to the
  start before that stores nothing. After that the copy stays under its id, without differences, as after "Make my own".
- Faults: full storage and every other failure keep the work, its steps and its object, and the next change or `save()` tries
  again; the browser asks before such a tab is closed. When the object was changed, removed or damaged elsewhere, the work goes
  on in a second object, "Tree (copy)", with `derivedFrom` and all steps, and `state.moved` says so. Nobody is asked, because
  "Keep both" is the default of the concept, and the work is safe at once.
- A version is a state that somebody may have taken along: the one a session found, one that `save()` or `close()` stored, and
  one every ten minutes of work without a pause. Only versions leave their hash in `earlierHashes`, for ever; the texts of the
  last 20, with their bases, are in the store `versions` and go with the object. To restore one, hand over `text`, `base` and `bases`. `change` has `replace` (keeps a version) and `amend` (does not).
- Undo of a `replace` outside a session is `take-back`: the object, its day, its hashes and its versions are what they were before that step. So the oldest version goes only with
  the next step, and the store can hold one more than the 20 that are shown. It is refused when anything was stored after the step. The same state is kept once, or going
  to and fro would push out the others. A hash that was a version stays in `earlierHashes` also while the object says the same again.
- Measured on arthur2 in Chromium. An event of a gesture takes 0.1 ms at most, and 1.3 ms at a sixth of the speed. A write
  takes about 8 ms for an asana and 100 ms for a sheet that carries 37 whole asanas (63 KB); at a sixth of the speed 45 ms and
  0.5 s, nearly all of it in one piece. Sheets with pins (E7-09) are much smaller; measure again there.
  A sheet with 10 variations of 10 asanas takes 80 ms and 0.5 s, probably because every variation reads the bases one by one
  until it finds its own. If that is felt on a phone, `engine/identity.ts` should read each base once.
- Limit: a page that is closed within 0.3 s after an edit loses that edit in Chromium, because nothing that waits is finished
  any more. After 0.4 s nothing was lost in 30 tries.
- Found in the review of E2, each needs a test here: (a) two tabs with different unsaved work must not share one place
  for it; (b) when storing an edit fails, the link between the stored draft and its saved document stays, so the next
  save updates that document and makes no second one; (c) that link is checked against the document itself, so that a
  draft never replaces an unrelated one.
- Proof: `npm run test:browser`: a drag of 30 events is one undo step; closing the tab 1 second after an edit loses nothing; editing a library asana creates a new id and leaves the original unchanged.
- Depends on: E9-03; engine: E3-11 (R5), E3-12 (R6). Size: M.

### E9-06 Figure component
- Goal: Draws a pose, small figures only when visible, cached by hash, camera and style.
- Read first: concept sections 5 and 9.
- Files: `ui/figure.tsx`, `ui/use-shown-size.tsx`, `ui/shown-size.ts` (when a figure is drawn), `ui/side-key.tsx`, `styles/figure.css`;
  `engine/render.ts`, `engine/frame.ts` (scale and floor), `engine/cache.ts`, `engine/side-letters.ts`, `engine/figure-words.ts`
  (the text alternative), `engine/library.ts` (the bundled asanas, each with its hash). To look at: `kit/figure-blocks.tsx`,
  and the Library with every asana.
- The size of the place is part of the cache key too: the free edge, the thinnest pen and the common floor are in pixels.
- The key takes the content hash from the caller: the object store and `libraryPoses()` have it. A pose that is being
  changed has none, and its picture is not kept. `hash` always belongs to `pose`; for the other side pass `side` and never
  a mirrored pose with the hash of the one before.
- Each figure is fitted alone. Two that are compared get one scale and one floor with `beside` (E9-35).
- "R black, L grey" is true for every style but Ruled, which has a dark and a lighter blue (E5-15). E9-45 checks the words.
- Proof: opening the Library draws only the cards on the screen or within half a screen of it (`library.browser.test.ts`); the figure has a text alternative; a picture test
  compares 45 and 300 units.
- Depends on: E9-02; engine: E3-12 (R6), E2-14 (R11), E0-05 (R12). Size: S.

## Part: Finding and looking

### E9-07 Search
- Goal: Normalised, ranked search over library and own asanas, with the closest names when nothing is found.
- Read first: concept sections 6.1, 6.2, 6.9 and 10.
- Files: `engine/search.ts`; in the engine package `src/search/closest.ts` (the closest names, and the order after a slip), `src/search/fields.ts` (what a
  pose is found by, folded once), `src/search/spelling.ts`, `src/format/nearest.ts` (the distance between two words).
- How a screen uses it: `search(query, { own, library })` gives `{ own, library, closest }`, each best first; `own` is shown before `library`, marked "Mine".
  `own` is what `listWork` makes, `library` the poses of `bundledLibrary()`; no hash is needed to search. Hand over the same objects at every key stroke,
  because the engine keeps the folded names with the object.
- Both shelves are searched at once and split afterwards. Searched one by one, "halasana" would show the own Malasana first, as a typing slip, although the
  library has exactly Halasana.
- Own asanas go first whatever they are found by, as the concept says, also by a tag. An own copy has the Sanskrit name and the other names of its original,
  so every spelling of the original finds it, also after it was renamed. The original stays in its place among the library: it is another asana, and nothing is hidden.
- With nothing typed `search` gives the library alone. My work is the place to look through the own asanas; 500 of them would push the library off the screen.
- Filters come after the search, never before it: among the seated asanas alone "halasana" would count as a slip for something else. So when
  `own` and `library` are not empty and the filters leave nothing, the filters are the reason, and "Clear filters" is the way out, not a closest name.
- Sheets are found by their names, with the same function. The Library shows the bundled sheets only: section 6.1 of the concept speaks of ready-made sheets and
  puts own asanas first, not own sheets, which My work searches.
- The closest names are in the engine and not in the app, because they need the same rule for spellings, which the engine does not hand out. How close is close: at most
  one letter in three is wrong, the rule that a misspelled word in a file has too (`mostWrongLetters`). With one in four, "savsna", "downwrd dgo" and
  "twisted triangle" got no answer; with one in three, 9 of 28 words that mean no asana got an odd one ("monday": Monkey Pose), with one in four 4. A wrong offer costs a glance, a missing one the asana.
  A query is held against the beginning of a name and of each of its words, because nobody types a long name to its end. At the same distance the name goes first of which least is missing.
- The names are given as they are written, English or Sanskrit, whichever is closer, and each finds its asana. `closest[n].name === closest[n].pose.sanskrit` says when to mark it
  `lang="sa-Latn"`. A pose stands there once, and a name once: the copies of Tree Pose do not fill the three places with Vṛkṣāsana.
- Found by the table: after a slip the finds were in the order of the library, so "Vrakshasana" gave Handstand before Tree Pose. The closest goes first now. "Warrior two" found nothing.
- Not found, because no rule for spellings leads there: other names, such as "downdog", "updog", "Mritasana", "Naukasana" (Wikipedia has a redirect for each). They belong into
  `aliases` of the pose files, never into a list in the search.
- Measured on arthur2 in Chromium at a sixth of the speed, 108 poses and 500 own asanas, the search alone without drawing: a key stroke that finds something 13 to 32 ms; one
  that finds nothing and looks for close names 70 to 140 ms, the longest for a query of 30 letters. The first key stroke after the own list was read folds all names: 125 to 180 ms, and
  up to 275 ms on a page just opened.
- Proof: a table test with at least 40 spellings, including all examples in section 10; 19 misspellings that find nothing and the name each must offer.
- Depends on: E9-03; engine: E2-06, E6-18 (R28), E6-19 (R29). Size: S.

### E9-08 Library screen
- Goal: Grid, Asanas / Sheets, chips for family and level, empty state with suggestions.
- Read first: concept sections 6.1, 6.2, 6.9 and 10.
- Files: `screens/library/`, `styles/library.css`, `ui/index-card.tsx`, `ui/close-names.tsx`, `ui/late-query.tsx` (the letter first, the results after it),
  `ui/return-place.tsx` (the place on the page after Back), `engine/read-library.ts`, `engine/library.ts`, `engine/sheet-sample.ts`, `store/portions.ts`,
  `vite-plugin-library.ts`, and `screens/asana/asana-view.tsx` with the names and the figure, which E9-09 fills.
- The build reads, checks and hashes the library and pins its sheets, because reading is most of the work and not hashing. The plugin puts the result in place
  of `engine/read-library.ts`, which does the same in Node for the tests; `tests/read-for-studio.test.ts` compares the two. Any problem in a file ends the build.
  The YAML texts are a file of their own, loaded when a variation needs its base. First task of the page on arthur2 at a sixth of its speed: 3.5 to 3.8 s
  before, 0.31 to 0.36 s after; the first figure stands after 1.7 to 1.8 s instead of 4.9 to 5.0 s.
- The filters come after the search. When they alone leave nothing, the page names them and offers "Clear filters", and the search stays. When the search finds
  nothing, it offers the closest names and "Clear search": clearing filters would not help there. A closest name clears the filters, because it may lie outside.
- The index is in the order of the Family filter, easy asanas first (`libraryPoses`), so it begins with standing ones. By file name it would begin with arm balances.
- Queries, filters and tab are signals outside the screen. The place on the page is kept for each entry of the history, for every screen: Back scrolls there and
  focuses the opened link, also when the list has to be read first, until somebody moves. A new visit begins at the title. A reload forgets the places.
- Own asanas are read in portions of 10 ms, and each name is folded then, so the first letter is not slow. A text counts in the search with its first 300 letters:
  the work grew with the square of the length, and a name of 100,000 letters, which anybody can send, stopped the page for 38 s.
- "+" and long press on a card came with E9-25.
- Proof: `library.browser.test.ts` at 390px width: type `shavasana`, open Corpse Pose; filters, place and focus survive going back; only the figures near the screen are drawn.
- Depends on: E9-06, E9-07. Size: M.

### E9-09 Asana view in 2D
- Goal: Large figure, angle chips, facts, cues and the row of variations. The commands come with the tickets that make them work.
- Read first: concept sections 6.1, 6.2, 6.9 and 10.
- Files: `screens/asana/`, `styles/asana.css`, `engine/angles.ts`, `engine/variations.ts`. For the way from a sheet:
  `engine/sheet-reading.ts` (`opens`), `engine/paper-pages.ts` (`cells`), `ui/paper-desk.tsx` and `screens/sheet/`. `ui/return-place.tsx` counts the
  links with one address, because an asana can come twice in a sheet.
- The angle is a state of the view and begins with the camera of the asana. An asana whose camera is none of the six chips has a seventh, "As drawn".
- Variations are the asanas with the same base in `extends`, and the base itself; the engine has no other relation between asanas. No bundled asana has
  `extends` before E6-14, so until then the row holds only what the teacher made, and an asana without variations has no row.
- Muscles are named by the place where they are felt. The description, the translation and the state of the review are not shown: the design has no place for them.
- In a sheet the figure of a pinned asana is a link, on the pages of a laptop too. One that the sheet carries has an address in the builder only, for a change (E9-28).
- Share and Export (`screens/asana/asana-dialog.tsx`) are dialogs with an address, `#/asana/:id/share` and `#/asana/:id/export`. `useCloseDialog` in `screens/use-close-dialog.tsx`
  closes every such dialog. The angle is kept by the page (`look` in `asana-view.tsx`), because Export makes pictures of what is seen and shows that at its top. What is shared is the
  asana itself, so there it is seen as it is drawn.
- "Add to sheet" stands beside Make my own, and alone for an own asana until Edit comes (E9-13). It takes the angle that was chosen or turned to into the step
  (`movedCamera`), and none while the asana is seen as it is drawn. Its message with Undo is a part of the bar, so it lies above the dock.
- `NotHere` in `screens/sheet/not-opened.tsx` is for asanas and sheets: the Library, Import and Recently deleted.
- Proof: `asana-view.browser.test.ts`: each chip changes the picture; an unknown id shows the empty state.
- Depends on: E9-08; engine: E2-06, E6-18 (R28). Size: M.

### E9-10 Asana view in 3D
- Goal: Viewer loaded on demand, camera shared with 2D.
- Read first: concept sections 6.1, 6.2, 6.9 and 10.
- Files: `screens/asana/view-3d.tsx`, `engine/viewer.ts`, `engine/angles.ts`, `Stage` in `screens/asana/asana-parts.tsx`; `gestures` and `onLost` in
  `packages/three/src/viewer.ts`, with `viewer/swipe.ts` beside it, which tells a finger that turns from one that scrolls.
- **One camera.** `Stage` has it, and both the drawing and the 3D figure are seen from it. An angle found by turning is a seventh one in the row, "As turned". It stays when
  another angle is chosen, so there is a way back. "Add to sheet" is to take the same camera (concept 6.2): the ticket that builds it lifts the state out of `Stage`.
- **A finger that starts sideways turns the figure, and may then go up and down too. One that starts upward or downward scrolls the page.** Two fingers enlarge the page, and the
  wheel scrolls it. The figure keeps its size and its place, so it is as in 2D. The words "Drag sideways to turn" stand beside the switch.
- For keys and screen readers the figure is a slider: the arrow keys go 15 degrees around it, up or down, and its value says from where it is seen.
  It is always from -180 to 180, also when a file says 270.
- three.js and the viewer are one file of 566 KB (143 KB with gzip), fetched when 3D is turned on for the first time. The drawing stays until the figure is there. Without a connection the page
  says so and offers Retry. The worker of E9-41 keeps every file of the build, this one too, so an installed Studio has 3D offline.
- WebGL that is missing or taken away leads back to 2D with a sentence, Retry and the same angle. The graphics memory is given back with the switch to 2D and with the page.
- Proof: `view-3d.browser.test.ts`: the network log shows `three` only after tapping 3D; the 2D picture uses the angle left in 3D.
- Depends on: E9-09; engine: E2-08 (R30). Size: M.

### E9-11 My work
- Goal: Lists, search, New sheet, starting points, Recently deleted.
- Read first: concept sections 6.1, 6.2, 6.9 and 10.
- Files: `screens/my-work/`, `store/trash.ts` (Recently deleted), `store/trash-time.ts` (the 30 days), `store/news.ts` (tells every tab that
  something changed), `store/follow.ts` and `screens/use-stored.tsx` (what is shown stays what is stored), `store/opened.ts` (the one store of the
  page, and whose an object is), `engine/listed-work.ts` (what a list shows and a search finds), `engine/sheet-cover.ts`, `remix/new-sheet.ts`,
  `screens/words.ts` (a sentence for every fault of the store), `ui/object-row.tsx`, `styles/row.css`, `styles/my-work.css`.
- `remove` moves the record with its versions into the store `deleted`, in the same transaction, and answers with a number.
  `restore([number], 'refuse')` puts back the same record and the same versions, letter by letter. The id is free meanwhile. When another object has it
  by then, nothing is restored (`taken`), and the screen asks. `'exchange'` lets the two change places, so the other one waits in Recently deleted with its
  versions. Nobody gets a new id, because one id means one thing.
- Keeping needs room. With full storage a large object cannot be moved, nothing is changed, and only then the screen offers "Delete for good" (`erase`).
- `openObjectStore` drops what was deleted more than 30 days ago. A page opens the store once, through `objectStore()`.
- Whose an object is: `watchOwn()` asks the store for its keys, which reads no object, `main.tsx` hands the answer to `placeOf` in `router.ts`, and the shell
  gets the place. Until the store has answered, an asana or sheet view marks neither place.
- A list is read again after every change in any tab, never twice at once, and only while its screen is shown. `useStored(load)` does that for a screen.
- Deleting is not in the mockup. "Select", as in the builder, turns the rows into check boxes; one Undo brings back all that went together.
- The search is `searchPoses` of the engine, for sheets too. The ids are left out, because nobody types their random letters.
- `remove` writes a copy, so full storage can refuse it, also for a small object: 1 of 60 times in Chromium after the storage was filled up, and it stays refused.
  `erase` was never refused (0 of 60). So whatever must make room uses `erase`.
- A text is read once: `readDocument` keeps what it has read, up to 2 million letters. The cover of a sheet is looked for only when its row is near the screen.
  Measured on arthur2, from the address to the list, for 150 asanas and 50 sheets that pin theirs: 0.4 s, at a sixth of the speed 2.0 s. When the 50 sheets carry
  12 whole asanas each it is 1.0 s and 5.8 s, nearly all of it reading YAML in one piece. If that is felt on a phone, read in portions here.
- "New sheet" stores an empty sheet and opens its address. A sheet that is left empty stays in the list with "No steps yet".
- Found in the review of E2: deleting an own asana left a sheet without its figure and without pages. A test here: after
  the delete every sheet that uses the asana still draws it, from its own copy.
- Proof: delete, undo, delete again, restore from Recently deleted; objects older than 30 days in it are removed at start.
- Depends on: E9-05, E9-06. Size: M.

## Part: Changing an asana

### E9-12 Make my own (asana)
- Goal: Create the variation with new id and prefilled name, and open it.
- Read first: concept sections 2, 3 and 6.3.
- Files: `screens/asana/asana-commands.tsx` (new), `screens/asana/open-asana.ts` (`source`), `engine/library.ts` (`libraryAsana`),
  `screens/sheet/use-make-own.tsx` and `sheet-head.tsx` (`MakeOwn`), `styles/asana.css`. `remix/copy.ts` was ready since E9-05 and is unchanged.
- One way for asanas and sheets: `useMakeOwn({ kind, source, open })`, the form that E9-33 gave it. A copy is stored by the tap, as with a sheet.
  The store is opened before the copy is made: without https there is no hash either, and only the store can say so. The first version stayed silent.
- A copy of a variation extends the same base, whose text goes along from the record that is copied. So it can be made when the base is gone from the device.
- The tap opens the variation in the editor (E9-13), `#/asana/:id/edit`, which says that it is the teacher's now.
- The commands stand above the dock on a phone and below the reading on a laptop: Make my own, or Edit for an own asana.
- Repaired here: the angles wrap to a second line where seven of them do not fit (E9-09), as every switch does now; tabs still scroll. The Library calls a
  received asana "Shared with you" and not "Mine" (E9-08).
- Proof: `asana-view.browser.test.ts`: the stored YAML has `extends` with the right hash and no overrides; renaming keeps the id; two copies with the same name
  stay two objects; two quick taps make one. `library.test.ts` copies every bundled asana.
- Depends on: E9-05, E9-09; engine: E3-12 (R6), E3-19 (R7). Size: S.

### E9-13 Editor frame
- Goal: Figure stage, panel with Choose / Move / Details / Precise, undo, redo, Hold to see original, Done.
- Read first: concept sections 2, 3 and 6.3.
- Files: `screens/editor/` (the frame), `screens/work/` (what the editor and the sheet builder do alike), `styles/editor.css`.
- One way to work on an object, moved out of the builder: `work/use-work.tsx` opens it, follows the session, names the window and keeps the address with
  it; `work/leaving.ts` stores it on leaving and brings it back when that fails; `work/work-messages.tsx` says one thing at a time (not stored with
  Retry, what was just done, moved to a copy, just made); `work/undo-redo.tsx`. `useOpenWork(route, desk)` is all that a screen calls.
- An asana of the Library, or a received one, opens in memory. The first change stores a copy, and the address follows it.
- Done stores and shows the asana. When storing fails the editor stays and says why. After Edit it goes back in the history, so that the page of the asana
  is not there twice; the entry of the history says so (`editor/way.ts`). An unchanged copy is stored nowhere, so Done shows its original.
- Hold shows `session.base` from the same angle, for as long as a finger, the mouse or Space holds. Enter and a screen reader switch it. An asana that was
  not made from another one has no such button.
- On a phone figure and panel share the screen and only the panel scrolls. A window that is too low for all of it, or a long message, makes the page scroll.
  Nothing lies over the figure, so the panel covers 0 percent of it.
- A tab is shown when it can do something. So far that is Details (E9-21) and Precise (E9-22).
- The original and the variation stand in one frame, so only what is different moves. `beside` of `Figure` (E9-35) gives two figures one scale and one floor and
  puts each into the middle of its place; that would still move the picture from side to side. So `inTurnWith` is for two figures that take turns in one
  place: they share the middle too (`inTurnOf` in `engine/frame.ts`, `middle` of the engine's `Stand`).
- "From Warrior II" leads to the trail of E9-35. A copy that is not stored yet has no page for it, so there it is plain text until the first change.
- How the next tickets plug in. They are built at the same time, so each has a file of its own and touches the frame in one place:

  | Ticket | Its file in `screens/editor/` | Its place in the frame |
  |---|---|---|
  | E9-14, later E9-15 and E9-16 inside it | `choose.tsx` | a line `choose` in `panels.ts`, the first |
  | E9-17, later E9-19 inside it | `move-2d.tsx`, `move.tsx` | a line `move` in `panels.ts`, after `choose`, and the dots in `EditorStage` |
  | E9-20 | `body-check.tsx` | in `Body` of `asana-editor.tsx`, in `.editor-messages` below `WorkMessages`, so it is in view with every tab |
  | E9-21 | `details.tsx` | nothing to add, the line `details` is there |
  | E9-22 | `precise.tsx` | nothing to add, the line `precise` is there, the last |

  - A part gets `PanelProps` (`panel.ts`): the session and its state. It changes the asana through `session.change` and nothing else, and a slider, a field or
    a pull is one gesture (`beginGesture`, `endGesture`). Undo, storing, failure and the address are the work of the frame.
  - `FIRST_PANEL` in `panels.ts` is the tab that is open at the start. Whoever adds a line before it changes it: Choose when it is there, else Move.
  - A part that is taken off the page must end its gesture itself, as `NameField` does: the tab can change in the middle of it.
  - Work outside of a session needs `addOpenWork` (`store/open-work.ts`), or "Reload" of a new version loses it. YAML that is typed and not valid yet is such work.
  - Only `EditorStage` draws the asana. It has the angle (`Look`, `engine/angles.ts`) and whether the original is shown. E9-17 lays its dots over the
    figure there and shows none while `isHeld`. Dots and the panel of Move share the picked joint: keep it in `Body`, above both.
  - The stage moves on the page when "New version ready" or a message appears, and the page can scroll. So a pull reads the place of the stage at every event.
  - The editor has no switch to 3D before E9-18. `View3d` of `screens/asana/view-3d.tsx` can be used then; its `gestures: 'turn'` lets the page scroll, and
    pulling needs another choice.
- Different from the design: the tabs are in the order of the goal above and not Precise before Details. The title is smaller than in the picture and its source stands
  beside it where there is room, because at 390 x 700 the panel needs the height. The laptop has the strip of angles that the asana view has, not a box.
- Proof: at 390 x 700 the panel never covers more than 45 percent of the stage; "Hold" shows the original and returns. `editor.browser.test.ts` has both, and
  a change that is stored, undone, moved to a copy and not stored.
- Depends on: E9-12. Size: M.

### E9-14 Choose: ready variations and mirror
- Goal: Row of variations, one tap applies, mirror.
- Read first: concept sections 2, 3 and 6.3.
- Files: `screens/editor/choose.tsx` (the parts of Choose, one line each), `take-variation.tsx`, `mirror.tsx`, `engine/ready-variations.ts`,
  `ui/picture-button.tsx` and `styles/pictures.css` (choosing by picture, also for the variations on the page of an asana).
- Decided: the row is the original first, in exactly the version the asana was made from, then all others made from the same one: of the Library, own
  and received. An asana that nothing was made from has no such row. The one that looks like the open asana is marked.
- Taking one gives its figure, props, view and words. The asana keeps its id, its name and its history, and every word field that the teacher wrote:
  one that neither the original nor a ready variation says so.
- Mirror turns figure, props and sides, and says which side is shown. Where left and right are alike it is at its limit and says so. Cues keep their
  words: "Turn the left foot" stays so, and the teacher has to read them after mirroring.
- Left for later: the Library has no variations of its own yet, so for its asanas the row shows what the teacher made from them.
- Proof: applying a variation and undoing it gives the identical YAML. `choose.browser.test.ts` compares the stored text letter by letter.
- Depends on: E9-13; engine: E3-19 (R7), E2-06, E6-18 (R28). Size: S.

### E9-15 Choose: borrow a body part
- Goal: Region, then donor by picture.
- Read first: concept sections 2, 3 and 6.3.
- Files: `screens/editor/borrow.tsx`.
- Decided: it opens inside the panel and not in a dialog, so the figure stays in view. First Arms, Legs, Upper body or Head, with none chosen at the
  start, then the Library in one row with a search. The teacher's own asanas come with a search, as in the sheet builder (`usePicks`).
- A tap on another asana takes the same part from that one instead. The last lender is marked for as long as nothing else changes.
- Left for E9-20: a borrowed part can take a hand or foot off the floor that `contact` names. Borrowing changes bones only, the body check says it.
- Proof: "Arms from Tree" on Warrior II changes only arm bones in the stored overrides. `borrow.browser.test.ts` reads them from the stored text.
- Depends on: E9-14; engine: E5-20 (R16). Size: M.

### E9-16 Choose: props
- Goal: Add, place and remove block, strap, wall, chair, bolster, blanket.
- Read first: concept sections 2, 3 and 6.3.
- Files: `screens/editor/props.tsx`, `engine/ready-props.ts`; in the engine `edit/use-prop.ts`, `edit/hand-block.ts`, `edit/place-prop.ts`.
- New in the engine: `addProp(pose, type)` puts a prop where this asana has a use for it, or gives null, and `removeProp` takes all of a type away.
  `defaultProp` stays for whoever wants one without a place.
- Decided: a tap adds, the next one removes, and each picture shows this very asana with the prop. A prop without a use keeps its place in the grid and
  says what it needs. Mat and ground are not offered.
- A block comes under every hand on the floor, and the hand is lifted onto it, because a prop never moves the figure and a hand on the floor would be
  inside the block. It is not offered when a hand does not get there without another fault, or for somebody who lies.
- The entries of `expect` and `contact` that the lifted arm makes false go with it, such as "the right hand touches the right foot" in Triangle. One that was false before stays. A block that
  makes anything else false is not offered: in Bhujapidasana the body sinks onto its feet when the hands are lifted. So no prop that the editor offers brings a finding.
- Wall behind the figure, or at the feet of whoever lies or leans on one side; chair under hips at the height of a seat; bolster as thick as the room
  under the chest, the hips or the knees; blanket under hips, knees or head; strap from a hand to the foot of a stretched leg, or between raised hands.
- Every prop is as large as the figure: its usual size times `root.scale`. For a figure so small that a file cannot hold the size, it is not offered.
- Removing right after adding gives back the very asana. Later a hand is laid down anew: its fingertips come back to the floor, but the elbow or the wrist
  can lie a little differently than before. Arms that are nearly straight then hold the body up as in a plank, and are straight. The claims that the block took away do not come back.
- Left for later: moving a prop to another place by hand.
- Proof: a block added to Triangle sits under the lower hand; removing it restores the picture. `props.browser.test.ts`, and `tests/edit/use-prop.test.ts` for every asana of the Library.
- Depends on: E9-13; engine: E5-13 (R19). Size: S.

### E9-17 Move: pull dots in 2D
- Goal: Dots, anchors, planted parts, snapping to the floor, both sides.
- Read first: concept sections 2, 3 and 6.3.
- Files: `engine/drag.ts` (which parts can be pulled, what a pull does to the asana, the floor, the side it shows), `engine/dots.ts` (where the
  dots are in a picture, which one a finger means), and in `screens/editor/`:
  `move-2d.tsx` (the dots), `use-pull.tsx` and `pull.ts` (one finger, from down to up), `move.tsx` (the panel), `use-moving.tsx` (what both share).
- Decided, the held picture: `Figure` takes a `room`, and a figure in it keeps its scale and its place whatever the pose does. The editor always gives
  one (`roomToPull`): the asana, its original, and as far as the hands and feet of both reach. So nothing jumps with another tab or with "Hold", and a
  raised arm stays in the picture. It is fitted again when the finger lifts. Upright and lying asanas are nearly as large as before: the smallest,
  Viparita Karani, has 82 percent of its size, half of all have all of it.
- Decided, the dots: one for each part that a teacher takes, ten in all: head, hands, elbows, hips, knees, feet. The mockup has two at the shoulders and two at the
  hips. Nothing is decided about what follows a shoulder (E5-19), and the hips move as one, so one dot in the middle says more than two that do the same.
- Decided, which one a finger means: the nearest within its square of 44 pixels. Of those that lie over each other the one picked already, else the one in front.
  So a hidden part is picked in the list "Part of the body" first and can be pulled then. That list is also the way for keyboard and screen reader.
- Decided, the floor: a part whose skin comes within 3 percent of the height above the floor goes down on it, and is held there from then on (`contact`). What lies on
  the floor is asked of the engine (`touchingOf`), so it is the same for a pull and for `lint`. One that is
  pulled away is not held any more. The panel says in words whether a part is held, with "Release" and "Hold it there". What was held at the start
  and lies there at the end keeps the `contact` that its author wrote.
- Decided, `shows`: an asana that was alike on both sides and is not any more shows the side that was pulled, without a question. The side is that of the part
  the teacher has just looked at, "Undo" takes it back with the pull, and an asana that becomes alike again loses it.
- Decided, claims: when a pull has made a line of `expect` false, the claim stays in the file, and the line of the body check under the figure says it (E9-20).
- Decided, how a pull ends: finger up is one step for undo, with the rest of the way of a fast finger gone at once. A finger that the system takes away and
  Escape leave no step. Another tab, another angle or "Hold" keeps what is pulled so far, as one step.
- Found: `touch-action` does nothing on a part of an SVG in Chromium. The browser took the finger away after a few pixels and scrolled. So
  `use-pull.tsx` stops the page at `touchstart`, on the dots only: beside them a finger scrolls as before. It adds the listener itself, because Preact
  drops `onTouchStart` where the browser says that it knows no touch.
- Changed in the engine, because the proof below did not hold for a finger that goes in small steps: `start` of `dragLandmark`, and a sole that
  tips. See E5-19.
- Measured on arthur2 (a ThinkPad T470) in Chromium with its processor slowed 4 times, one step of a pull with everything it asks (`pulledTo`), 8 steps on each of
  the 109 library asanas. Hips: median 8.7 ms, 95 percent under 33 ms, the slowest 75 and in a second run 96 ms (Padahastasana). Hand: 4.6, 8.3, 22 ms. Foot: 4.1, 11.9, 44 ms. Knee: 2.2,
  6.5, 12 ms. Not slowed, hips: 3.0, 10.6, 27 ms. Drawing included, a pull of the hips of Warrior II had a picture every 21 ms (95 percent under 37), one of
  the hand every 17.5 ms (27). So the 8 ms of the concept hold for hands, feet and knees at the median, and not for hips. No real phone was measured.
- For E9-18: `pulledTo`, `pulledToEnd` and `withSide` take a point of the room and know no picture. `Pull` needs from its view only the target under
  the finger; `dotAt` takes any dots with `x`, `y` and `depth`. The picked part and "Both sides" are in `Moving`, above both views.
- For E9-19: the buttons go into `Move`, below the list, for `moving.picked`. `twinOf` gives the other side for "Both sides". Each tap is one `session.change`.
- Known: a foot that is lifted can let the body settle onto what is up to 3.5 percent above the floor (E5-19). Then the figure comes down by that much at once.
- Proof: `move.browser.test.ts`: a scripted finger lowers the hips of Warrior II by 10 percent: both feet stay within 1 percent of body height, the body check finds
  no fault of the body (two lines of `expect` are false then), and one undo gives the same YAML letter by letter.
- Depends on: E9-13; engine: E5-18 (R13), E5-19 (R14). Size: L.

### E9-18 Move: pull dots in 3D
- Goal: The same behaviour in the 3D view; empty space turns the camera.
- Read first: concept sections 2, 3 and 6.3.
- Files: `screens/editor/move-3d.tsx`; `pull-dots.tsx`, the dots of both views, taken out of `move-2d.tsx`; `screens/asana/way-switch.tsx`, the 2D / 3D switch, taken out of
  `asana-parts.tsx`; `engine/dots.ts`, whose `PulledView` (the dots, and the point of the room under a place) is all that a pull knows of the figure; and in
  `packages/three` `viewer/place.ts`: the viewer has `placeOf`, `pointAt` and `onDraw` now.
- Decided: the dots are the same SVG over the canvas, with the same squares of 44 pixels, and not the viewer's own `onPick` and `onDrag`, which take hold of any bone and
  would make another pull. A finger on a dot never reaches the camera. Beside the dots a finger that starts sideways turns the camera and one that starts
  upward or downward scrolls the page, as on the page of an asana.
- Decided: a pull moves in the plane through the dot that faces the camera, as in 2D. The 3D camera has perspective, so the same way on the screen is not exactly the same way
  in the room as in the drawing; the same way in the room gives the same YAML, letter by letter, and `engine/dots.test.ts` proves that for four parts.
- Decided: the switch stands below the angles in every tab, "As turned" joins the angles after a turn, and the drawing takes over the angle.
- Proof: `move-3d.browser.test.ts`: the same scripted pull in 2D and in 3D from the same angle gives the same YAML, for a hand and for the hips; the dot stays under the
  finger; beside the dots the camera turns and the asana stays as it is. `viewer/place.test.ts` holds the way to the screen and back.
- Depends on: E9-10, E9-17; engine: E2-08 (R30). Size: M.

### E9-19 Move: more and less buttons
- Goal: Tapped joint, plain words, steps of 5 degrees, spoken announcement.
- Read first: concept sections 2, 3 and 6.3.
- Files: `screens/editor/nudge.tsx` (the buttons, below the list of the parts in `move.tsx`), `engine/nudge.ts` (which there are for a part, what a tap does, what is
  said), and in the engine `edit/turn-joint.ts`: `turnJoint(pose, bone, channel, { by, bothSides })` and `jointAngle`. `adjustJoint` of E2-11 could not be used: it
  turns a joint only where the pose gives angles, and nearly every asana gives directions. It stays for Precise (E9-22).
- Decided, which buttons: those of the joints that move the part, under the name of each joint. A knee has knee and hip, an elbow has elbow and shoulder, because
  neither hip joint nor shoulder has a dot. A hand has wrist and forearm, a foot ankle and foot, the head head and neck, the hips pelvis, lower back and upper back.
- Decided, a knee or an elbow over a planted foot or hand: the foot stays and the hips move, the shortest way with which the other planted limbs keep their bend.
  So Warrior II comes up over both feet and its back leg stays straight. Only where that is not possible the other limbs bend too, and where the trunk is held by the
  floor the foot slides along it. Without this a foot that is "held on the floor" would have left its place with every tap.
- Decided, every other joint takes along what hangs on it, and what else is on the floor stays there. A hip joint does take its own planted foot along; the
  foot is held for as long as it is on the floor for `lint`, as after a pull. The pelvis tilts over legs that keep standing.
- Decided, "Straighten" ends at straight, not at the 8 degrees beyond that lint leaves a knee.
- Decided, what is said: "Right knee, bent less, 85 degrees.", visible and as `role="status"`, until something else changes the asana.
- Measured on all 109 library asanas, 5 degrees each way: an angle is within 2 degrees of what was asked or the asana stays as it is, and the Studio says "It does not go
  further that way." That happens mostly for a hip or a shoulder whose limb lies on the floor already (38 of 207 for the hip), and in 0 of the trunk. Median 0.5 to 2 ms in Node,
  95 percent under 32 ms, the slowest 61 ms.
- Hidden besides the list below: a turn about the length of a bone when what hangs on it is in line with it, for nobody would see it (upper arm, forearm, thigh); the
  roll of the foot, which is drawn as one line; the turn of the neck, because the head has it.
- Where a plain word of `ROM` is not true (measured in E4-15 with one tap of 5 degrees on a standing figure; the
  first three are held by `plain-words.test.ts`), the pair is hidden: beyond 60 degrees to the side for the first three, and for the forearm too:
  - Shoulder, "Forward, then up / Down, then back", arm at `abduct: 90`: the arm moves 0 degrees, it only spins.
  - The same pair at `abduct: 120`: the arm moves 2.5 degrees the opposite way, back instead of forward.
  - Hip, "Toward chest / Away from chest", leg at `abduct: 85`: the leg moves 0.44 degrees, too little to see.
  - Forearm, "Turn thumb out / Turn thumb in", arm level at the side: the thumb goes up and down instead.
- Knee, "Turn shin out / Turn shin in": offered from the bend on with which a knee turns as far as it ever does, which the engine knows (`rangeAt`): 30 degrees.
- A movement without `plain` words (the twist of the wrist) gets no button.
- Proof: `nudge.browser.test.ts`: a keyboard-only test straightens the front knee of Warrior II by 15 degrees, 85, 80, 75, with both feet in their place; the button stops
  at the joint limit and keeps the focus. `tests/edit/turn-joint.test.ts` and `engine/nudge.test.ts` hold the rest.
- Depends on: E9-13; engine: E2-11 (R15), E4-15 (R18). Size: M.

### E9-20 Body check with fixes
- Goal: One line in teacher language, with a one-tap fix.
- Read first: concept sections 2, 3 and 6.3.
- Files: `engine/issue-words.ts` (every sentence about a finding, also for Review of E9-36), `engine/body-check.ts` (which findings are said, and what a tap can do),
  `engine/body-worker.ts` and `engine/live-body.ts` (it runs beside the page; `engine/ask-newest.ts` is shared with the live pages of the builder),
  in `screens/editor/`: `body-check.tsx` (the line), `use-body-check.tsx`.
- Decided, when it is worked out: in a worker, for the newest state only, so a pull loses nothing to it. The sentence follows the hands at once. The fixes
  are looked for when the hands have rested for 0.3 seconds, because one answer can take as long as many checks. Until then the buttons keep their
  place and do nothing, so the panel does not jump under a finger that taps "Bend" again and again. A change of the name or the cues starts no check.
- Decided, one finding at a time, with "Next (1 of 3)" where there are more. It is the first one, or the one that somebody went to for as long as it is there. What no body can do comes first, what only few can last. Both points of one hand or one foot are
  one finding: "The left hand does not reach the floor". The fingertips or the toes are named only where the rest is on the floor.
- Decided, the words: "does not reach" and not "no longer reaches" as in the concept, because it may never have. The engine calls it an error where no body gets
  ("further than a knee can") and a warning where few do ("further than most can"). A bent shoulder or hip "moves", because no plain word for its direction is always true.
  A false line of `expect` is said as what the asana asks for: "In this asana the left knee should be straighter." No degrees.
- Decided, the original: some asanas of the Library, Lotus among them, go further than most bodies, and the engine warns there. Whoever makes an asana of one does not hear that as long as
  no joint goes further than in the original, mirrored or not. An error is always said.
- Decided, the commands, each one step of Undo: "Limit it"; "Reach down" and "Let it float" (it is no floor contact any more); "Leave it so" (the asana does not ask for it any more);
  "Put it on the floor"; "Left side" and "Right side"; "Take that out" (the side). "Reach down" and "Limit it" are there only when the engine has a fix that brings no
  new finding. Where the only one would be that both sides are alike then, the side is taken out with it.
- It never blocks: Done stays as it is, and a screen reader hears the line politely and not as an alarm (`warning`, a tone of `ui/message.tsx`). On a low phone (700 pixels) the page
  scrolls while the line is there, as with every message.
- Left for E9-17 and E9-18: the error outline of the design at the dot of the joint. `BodyFinding` has no joint yet; add it there. E9-17 says false claims in the panel of Move with
  sentences of its own (`engine/claim-words.ts`): this line says them in every tab, so those go when the two meet.
- Proof: `issue-words.test.ts` has a sentence for every code of `ISSUE_CODES` and every relation, made from real findings; `body-check.test.ts`: "Reach down" removes the finding.
  `screens/editor/body-check.browser.test.ts` does the same with a finger, with Undo, and with 41 changes one after the other.
- Depends on: E9-13; engine: E4-15 (R10), E5-21 (R17). Size: M.

### E9-21 Details
- Goal: Name, Sanskrit, cues, breath, gaze, level.
- Read first: concept sections 2, 3 and 6.3.
- Files: `screens/editor/details.tsx` (the fields), `engine/details.ts` (what they write).
- A text field is one gesture, from its first letter until it is left, so one step of Undo. A choice is one step too.
- Decided: an empty name is never written. The last one stays and the field says so (`NameField` of E9-13).
- Decided, a cleared field: a variation gets the value of its base, because it says only what differs and cannot say that something is missing. While the field is empty it says
  "Left empty, it is as in Warrior II.", and when it is left the value of the base stands in it. An asana without a base says nothing then.
- Decided, breath, gaze and level are lists with every value of the format. The value of the base says so: "Exhale, as in Warrior II". "Not said" is there only where the base says nothing.
- Decided, the cues are one field with one cue on each line. Empty lines are no cues.
- The note that concept section 6.3 names is a field of a step of a sheet, and the format has none for an asana, so it is not here.
- Proof: `engine/details.test.ts`, and `screens/editor/details.browser.test.ts`: edited cues show in the asana view; clearing a field returns to the value of the base;
  one Undo for each field.
- Depends on: E9-13. Size: S.

### E9-22 Precise layer
- Goal: Sliders with terms and degrees, camera, muscles, YAML text with error list.
- Read first: concept sections 2, 3 and 6.3.
- Files, in `screens/editor/`: `precise.tsx` (four parts to open: Joints, Camera, Muscles, Text), `precise-angles.tsx`, `precise-camera.tsx`, `precise-muscles.tsx`, `precise-text.tsx`,
  `dial-list.tsx` (sliders that turn something of the asana), `use-gesture.tsx`, `use-asana-text.tsx`. In `engine/`: `joint-dials.ts`, `camera-dials.ts`, `dials.ts`,
  `muscle-choices.ts`, `asana-text.ts`. In `ui/`: `range-field.tsx`, `source-area.tsx`, `degrees.ts`. `styles/precise.css`.
- Decided, from a direction to joint angles: the figure does not move, and nothing is taken off the angles to please the check. When the body check finds something that it did not find before,
  its line says it as always, with "Limit it", and the panel says why it comes now: "The figure has not moved. Joint angles are checked more closely than a direction, and the body
  check has found something. Undo takes the angles back." The finding is not said twice. The sentence goes with the next change of the body. Measured with the check of the editor in the
  whole asanas of the Library, after E6-20: 84 of 1,334 switches of one bone find something, and in 10 of them a knee or an elbow is bent sideways, always by more than one degree.
  Before, 100 of 1,227 switches said so for less than one degree of rounding. The check overlooks that now (`rangeIssues` in `anatomy/rom-check.ts`): the angles stay as they
  are, because a switch must not move the figure.
- Decided, a sideways bend of a knee or an elbow has a number without a slider: "This joint has no such movement. 0 takes it out." It is there only while the asana has one, because
  otherwise nobody could find what the check is about.
- Decided, the terms are those of `ROM`, the name of a joint is that of `jointName`. A slider ends where the range of the joint ends, for the turn of a knee with the bend it has now (`rangeAt`). The number beside it takes whatever the format takes, and then
  the body check has its say. A direction, the whole figure and the camera say in words which way they go, and a test moves the figure for each.
- Decided, one step of Undo is one way of a finger, a key for as long as it is held, or one typed number. A slider counts from the asana before the touch, so an azimuth is not lost
  on the way over the pole.
- "Both sides" gives the other limb the same angle. When that one is given in the other way it is said in the same way first, so it keeps the angles that nobody turns.
- Decided, the camera is the one that is stored with the asana. When it changes, the figure is seen from it, whichever view was chosen under the figure before (one line in `EditorStage`). A camera with a name
  is written by its name.
- Decided, the text is the whole asana, also of a variation: what differs is worked out when it is stored. The figure follows with every letter that leaves it valid. A text that is not valid changes nothing and is kept,
  with everything that is wrong, each with path, line and reason and a way to the line. An `id` that is another one is a problem like these. Comments are not kept, and the hint says so.
- When the work goes on in a copy (`moved` of E9-05), such a text goes along, for an asana in a sheet too. When it is opened again, the id in it is the one of the copy.
- A text that is not valid yet stays while the page is loaded (`store/unfinished.ts`): in another tab of the panel, and when the asana is opened again. When the asana was changed meanwhile, the panel says that the
  text will take the place of that change. It is open work until it is valid or given up, also after the editor was left: a new version does not reload, names the asana and leads to it, and the browser
  asks before it closes the window.
- A copy that nobody has stored yet gets a new id with each visit. So its address in the Studio (`Session.address`) is the one of its original until it is stored, and such a text is there again too.
- Found on a slow machine: a text that was typed before the first effect of the page ran did not go along when the work became a copy, and nobody found it again. The text follows its work from the first letter now.
- Such a text is not on the device. A phone that ends a hidden page without a question takes it along, and the panel says that it stays while the page is open.
- What was opened stays open, and the joint stays chosen, as long as the page is loaded.
- Left for E9-17: the joint that is picked at a dot and the one of the list here do not know each other.
- Proof: `precise.browser.test.ts`: invalid YAML shows path and reason and leaves the figure unchanged; every slider goes with the keys; one step of Undo for a finger and for a key.
  `joint-dials.test.ts`, `camera-dials.test.ts`, `asana-text.test.ts`, `muscle-choices.test.ts`. `update.browser.test.ts`: no reload over a text that is not valid yet, also after its editor was left.
- Depends on: E9-13; engine: E3-19 (R8), E4-15 (R10), E2-11 (R15). Size: M.

## Part: Sheets

### E9-23 Sheet view
- Goal: Reading list on a phone, pages on a laptop, Keep screen on, Make my own.
- Read first: concept sections 3, 6.4 and 6.5.
- Files: `screens/sheet/`, `engine/step-words.ts` (a step in words), `engine/sheet-reading.ts` (a sheet as a list), `engine/paper-pages.ts` (its pages),
  `engine/shelf.ts` (gone since E9-08, which reads the library in the build), `ui/paper-desk.tsx`, `ui/tally.tsx`, `ui/use-screen-on.tsx`, `ui/use-wide.tsx`, `styles/sheet.css`.
  `remix/copy.ts` was ready since E9-05 and is unchanged.
- One entry for each step, with the numbers that are printed: a step on both sides has two cells on paper, so it is "7 + 8" here. With a number of its own the
  phone and the handout would disagree from the first such step on.
- The wording comes from `step-words.ts` alone: `spokenStep` for a screen reader ("Step 7, Warrior II, right side, 5 breaths."), `practiceWords` for the line that
  is seen ("R + L, 5 breaths, exhale"). The figure says the whole step, so the line below it is hidden from a screen reader and nothing is heard twice.
- A laptop shows the pages so large that their smallest letters, the page number, have 16 px: an A4 page is 1200 px wide. At 1280 px whole lines
  are in view, with the rounds of a section at their end, and only the empty edges are not: the lines have 1082 px and the desk 1088. In a narrower window the page begins with a margin before its text
  and scrolls sideways. Every step is
  there in words too. Zoom and moving the page came with E9-37.
- An own sheet is looked for first, then one of the library. When the store does not open, a bundled sheet can be read all the same, and Make my own says why it
  fails. A damaged own sheet is never replaced by a bundled one. Without https there are no hashes, so nothing can be shown and the reason is said.
- A step whose exact asana is not here keeps its place, its name and the reason, and nothing else is drawn for it. Such a sheet has no pages: a laptop says why
  and shows the list. Pins are looked up in the library only, because an own sheet carries its own asanas (E9-05).
- Keep screen on: the lock is asked for by the tap, again whenever the page is seen again, and given back by the next tap and on leaving. A refusal is said and
  clears the check. A browser that cannot do it shows no control.
- The library was read file by file here, because building all of it took 213 ms in Node on the Mac. Since E9-08 the build reads it once for all.
- Measured on arthur2, from the address to the list and to the first figure, 390 px: Hatha Beginner 0.33 s and 0.38 s, at a sixth of the speed 1.7 s and 2.05 s;
  Ashtanga Primary, 60 figures, 0.44 s and 0.50 s, slowed 2.2 s and 2.65 s. The pages at 1280 px: 0.46 s and 0.67 s, slowed 2.6 s and 3.8 s.
  Make my own, from the tap to the copy: 0.09 s and 0.16 s, slowed 0.46 s and 0.76 s.
- Not shown, because their screens do not exist yet: Print, Share, Keep, Edit, and a tap on a figure that opens its asana. The notes are at their tickets.
- Found on the way: whatever is positioned in a page was painted over the navigation of a phone, in My work too. `main` is a layer of its own now.
- Different from the design: a hold that has no room beside the name goes below it with its strokes, where the design leaves the strokes out. CSS cannot tell the two cases apart.
- Proof: a bundled sheet opens and becomes an own copy with `derivedFrom`; the text for a step reads as in section 10.
- Depends on: E9-05, E9-06; engine: E7-02, E7-07 (R20). Size: M.

### E9-24 Sheet builder: sections and adding
- Goal: Create, rename, repeat and remove sections; picker that stays open.
- Read first: concept sections 3, 6.4 and 6.5.
- Files: `screens/builder/`, `styles/builder.css`, `engine/found-asanas.ts` (each asana of a sheet is looked up once), `engine/sheet-draft.ts` (the sheet at this
  moment), `engine/sheet-edits.ts` (adding an asana), `engine/pick-list.ts` (what can be picked), `engine/live-paper.ts` and `engine/paper-worker.ts` (the live page).
- New in the engine: `repeatSection`, and `placePoseEntry`, which puts a pin, a variation or a whole pose into the list of a sheet. `placePose` knows whole poses
  only: beside a pin of the same asana it would have made a second one, "tree-2".
- An asana of the Library goes in by its hash, one of the teacher with everything it says and the text of its base. The same asana twice is one entry.
  One that has a left and a right is added with both sides, because that is how it is taught. How long it is held is not said until E9-25.
- An asana goes to the end of the last section, or of the one chosen under "Add to", which is there from two sections on. A sheet without a section gets "Practice".
- The picker of a phone has an address, `#/sheet/:id/edit/add`, so Back closes it. On a laptop the same address shows the builder, where the picker is always open.
- Own asanas appear when somebody searches, before those of the Library and marked "Mine". They are read when a search begins, not after every change of the store.
- A name changes with every letter, and all of it is one step for undo. A name cannot be empty: the field says so, and the last one stays. A section that came
  without a name is called "Section 3" here and can be given one. Its paper stays as it is, with an empty band.
- An empty section stays and says "No asanas yet.". The view to read and the paper show it with its name and its rounds, once the sheet has a step. Rounds go from 1 to 108. A removed section can be brought back by the message, until something else is changed.
- A step whose asana is missing keeps its place, name and reason. The page column says why there is no page. Everything else can be changed.
- A sheet of the Library or a received one at `/edit` is a copy in memory. The first change stores it, and the address follows. The same happens when another tab
  has changed or deleted the sheet: the work goes on in a sheet of its own, with a message.
- Leaving stores at once. Whoever comes back waits for that. When it fails, the builder comes back with the work, the reason and Retry, because the work is nowhere else.
- The live page is laid out in a worker, because that takes longer than the time between two letters. While it lays out one state, only the newest of those that
  come is kept. The page shows each answer, so it may be one state behind while somebody types, and it always ends with the newest. To leave out an answer that is
  already behind was the other way: then somebody who types without a pause would see no new page at all.
- Measured on arthur2 at 1280 px with the Ashtanga Primary sheet, 76 steps: a letter in the name is on the screen after 7 ms, at a sixth of the speed after 36 ms
  (the middle value; 170 ms at most, when a page arrives in the same moment). The page shows it after 0.29 s and 0.36 s. An added asana is in the list after 0.04 s
  and 0.22 s, on the page after 0.21 s and 0.47 s. Before an unchanged section was left alone, a slowed letter took 160 ms.
- Make my own opens the builder now, and the message about the copy is there until its first change or until another page opens (`useNewCopy` in `work/use-work.tsx`, for asanas and collections too). The sheet view of an own sheet has Edit. A row in My work still opens the view.
- Found on the way: a dialog gave its focus back, and then the frame took it for the title. `useReturn` leaves the focus and the place alone now when the focus is
  in the page already. `replaceRoute` keeps the entry of the history, so a sheet whose copy gets the address does not jump to its top.
- The picker lists the asanas in the order of the Library: both take `libraryPoses()`.
- Preview of a copy that nobody has changed leads to the pages of its original, because the copy is stored nowhere. After a change it stores first and then opens
  the pages (E9-25). When storing fails, the builder stays and says why.
- The Library is in the first script since E9-08, and what reads a sheet is 4 kB beside it. So the sheet view, the pages and the builder load nothing on their own any more.
- "This sheet has no steps yet" and "Nothing to print yet" offer Add asanas for an own sheet (`screens/sheet/no-steps.tsx`). One that was received has Make my own.
- Different from the design: the figures in the list have 96 px and are still smaller than in the mockups. The live page is a window on a page that can be read, and
  not the whole page. "Rename" stands beside the title, because a title that is a field does not look like one.
- Left open: no ticket has a field for the description of a sheet.
- Proof: build a 12-step sheet with 3 sections in a browser test, reload, same YAML.
- Depends on: E9-07, E9-23. Size: M.

### E9-25 Step details
- Goal: Side, breaths or seconds, in or out, note, seen from, duplicate, remove.
- Read first: concept sections 3, 6.4 and 6.5.
- Files: `screens/builder/step.tsx` (the row), `step-details.tsx` (its fields), `use-opening.tsx` (what is open), `use-typing.tsx` (one undo for what is typed),
  `builder-head.tsx` (Preview), `engine/step-edits.ts`. For the Library: `screens/add-to-sheet/`, `remix/sheet-addition.ts`, `ui/use-long-press.tsx`, `ui/index-card.tsx`.
- The whole row opens the details below it: side and hold at once, the rest behind More. One thing is open at a time, a step or the settings of a section.
- What goes without saying is not written: one breath, one side as drawn, no breath, no note, the angle of the asana. All five taken back leave the step as it was.
- Breaths and seconds take each other's place, five seconds for a breath, so that nobody begins again. Breaths go from 1 to 108, seconds from 5 to 3600 in steps of 5.
  A change of the unit keeps to that: an hour becomes 108 breaths.
- An asana without a left and a right has no choice of sides. A step that asks such an asana for a side cannot be drawn, and there "One" is offered as the way out.
- "Seen from" has the six angles of the asana view, and "As in the asana". Another angle from a file stays a choice as long as it is the chosen one.
- Duplicate puts the copy right after the step. Remove has a message with Undo. A step that is open shuts when another asana takes its place.
- "+" or a long press on a card opens the own sheets, the last changed first, and New sheet. The asana goes to the end of the last section. The message stays in view
  with Undo and Open. Undo gives the sheet back letter by letter, and is refused when the sheet was changed since. Received sheets are not offered: they stay as they came.
- A long press is a finger or a pen that rests for half a second. A mouse keeps the menu of the browser.
- Left for E9-26: the grip, Move up, Move down, Move to section and Select (the design has the Move commands behind More: `More` in `step-details.tsx`).
  For E9-28: "Change this asana" beside Swap in `.step-asana`, and "Only in this sheet" in the line of More.
- Proof: every field changes the YAML and the preview; count and seconds exclude each other.
- Depends on: E9-24. Size: M.

### E9-26 Reorder
- Goal: Drag by the handle on touch and mouse, move buttons, select several.
- Read first: concept sections 3, 6.4 and 6.5.
- Files: `ui/use-reorder.tsx`, `ui/reorder.ts`, `ui/reorder-page.ts` and `ui/grip.tsx`: rows dragged by a handle, for every screen, in one list or through several. In
  `screens/builder/`: `use-steps.tsx` and
  `use-moving.tsx` (what is done to steps), `steps-commands.tsx` (the buttons for one step or for several), `use-selection.tsx`, `use-list.tsx` (all of it together),
  `builder-share.tsx`. Engine: `packages/engine/src/sheet/step-group.ts`.
- The sheet changes once, when the step is dropped: one step for undo. Rows are read from the page before every picture, so a message that moves the page changes nothing.
  When the sheet changes during a drag, nothing is dropped. The same with Escape.
- The row does not float under the finger: it stays in its place, marked, and a blue line shows where it would go. A floating row needs a position written by a script, and
  `design-rules.test.ts` allows no style outside the style sheets.
- The handle is for a finger or a mouse and says nothing to a screen reader. For everybody else Move up, Move down and Move to section do the same, behind More.
  The step stays open and the command keeps the focus, so it can be pressed again. The new place is announced.
- "Move to section" puts a step at the end of the section. A sheet with one section does not offer it.
- Select stands above the list with the number of asanas, as in My work, and Done stays in view. The bar then has the commands for all that are selected. They stay together
  when they move, and the copies are selected after Duplicate. A selected step that is dragged takes the others along.
- Share stands beside Preview. It stores first, and its dialog has an address over the builder, `#/sheet/:id/edit/share`, so Close and Back lead to the builder.
- Left open: sections cannot be moved in the builder. The engine has `moveSection`, but no ticket asks for it.
- Proof: touch-driven browser test moves a step to another section; the same move with the keyboard gives the same YAML.
- Depends on: E9-24. Size: M.

### E9-27 Swap an asana
- Goal: Suggestions: variations, same family, search.
- Read first: concept sections 3, 6.4 and 6.5.
- Files: `screens/builder/swap.tsx` (the dialog), `use-swapping.tsx` (what happens), `engine/swap-list.ts` (what is offered), `swapAsana` in `engine/sheet-edits.ts`.
  `asana-picker.tsx` and `use-picks.tsx` are for both now, Add and Swap: one search, one kind of tile.
- Swap stands below the side and the hold of an open step. Before anybody searches, the dialog has "Variations" (the asana it is a variation of first, then the others of that,
  those of the teacher too) and "Same family" (those of the teacher first). A search finds everything. An asana that has neither shows the whole Library.
- Side, hold, breath, note and angle stay, the label goes. **An asana without a left and a right takes the side away**, because the concept keeps it only where there is
  one and such a step cannot be drawn (E7-08). The message says so: "It has no left and right, so it is done once."
- The other way round nothing is made up: a step that asked for no side shows the new asana once, as it is drawn. The step stays open with its Side beside it.
- One swap is one step for undo, and its message has Undo. The old asana leaves the sheet with the last step that shows it.
- Select has no Swap: the concept has it at a step, and names only moving for several at once.
- Proof: side, count and note stay; the old pose leaves the `poses` list if unused.
- Depends on: E9-25; engine: E7-08 (R24). Size: S.

### E9-28 Change an asana inside a sheet
- Goal: Only in this sheet, also at other steps, Save to my asanas.
- Read first: concept sections 3, 6.4 and 6.5.
- Files: `remix/scope.ts` (what a change touches, and "Save to my asanas"), `engine/step-asana.ts` (the asana of a step, read and put back), `store/sheet-asana.ts` (the session).
  In `screens/builder/`: `step-asana.tsx` (the page), `open-step-asana.ts`, `use-only-here.tsx`, `only-here-dialog.tsx`, `scope-words.ts`. In `screens/editor/`: `EditorBody` and
  `EditorBar`, the same for an asana of My work and for one in a sheet.
- "Change this asana" stands beside Swap and opens `#/sheet/:id/edit/asana/:section-:step`, for example `2-3`, counted from 1. It is a page of the builder: the sheet stays open under it.
  Done and Back lead to the step, which is open, with the focus on the button. A step without a figure has no such button.
- `SheetAsana` is a `Session<'pose'>` that has the session of the sheet behind it, so no panel knows the difference. `Session` is the public side of the class `ObjectSession` for that.
  A change is one of the sheet, and so is its step for undo. In the editor Undo ends where the asana was opened. As long as nothing is changed, nothing in the sheet is.
- Decided: **a change is made to a copy with an id of its own**, a variation of what the step showed, unless that asana is only in this sheet and only at this step: then it is changed itself.
- Decided: **the copy keeps its name**, without ", variation", because the sheet prints it. Label, side, hold and note of the step stay.
- "Also at steps 8 and 14" is off at the start. Ticked after a change it is a step of its own for undo. The numbers are the printed ones, so a step on both sides has two.
- The asana is edited as it is drawn, not mirrored for the side of the step, and in the style of the sheet (`SheetStyle` in `ui/figure.tsx`).
- "Only in this sheet" stands in the row, and as a link beside More. It says at which steps, and offers "Save to my asanas": the same asana under the same id, so the sheet does not change.
  From then on the sheet uses an asana of My work, and E9-29 and E9-36 find it.
- Whoever changes an asana in the sheet in another way than by `add` and `swap` calls `learn` of the workbench at each step for undo.
- Proof: `screens/builder/step-asana.browser.test.ts`: the change appears in this sheet only; another sheet with the same asana has an unchanged hash.
- Depends on: E9-13, E9-25; engine: E3-12 (R6), E7-09 (R26). Size: M.

### E9-29 Change it everywhere
- Goal: "Used in N sheets": Update all, Choose, Leave.
- Read first: concept sections 3, 6.4 and 6.5.
- Files: `remix/pins.ts` (`updatesOf`, `swapsOf`, `backTo`), `engine/used-in.ts`. In `screens/editor/`: `everywhere.tsx` (the question, and the line in the editor), `spread.ts`
  (which sheets), `everywhere-words.ts`, and Done in `editor-head.tsx`.
- While an asana that sheets show is being changed, a line says so: "Used in 3 sheets. They keep the drawing they have until you update them."
- Done stores the asana and then asks once, and only when it has changed: Update all, Choose, Leave them. Leave is chosen at the start, and Escape means the same.
  With one sheet there is no Choose. In Choose nothing is ticked at the start. Back asks nothing and changes no sheet.
- All chosen sheets change in one `change` of the store, or none does: when one was changed in another tab meanwhile, the dialog says which. Undo stands in the same dialog and takes
  all of them back, letter by letter.
- No session is open on a sheet then, because the editor of an asana from My work is a page of its own.
- Of an asana that nobody can change, one of the Library or a received one, the editor makes a copy. Then the question is to swap it into the sheets that use the original, at every step that
  shows it. As with every swap the label of a step goes.
- Decided: **an asana that was changed in one sheet only is not touched**, also when it is a variation of the one that changed. Its sheet tells of the newer drawing (E9-36).
- Decided: **a received sheet is neither counted nor changed**, because it stays as it came.
- "Make my own" stores the copy before the editor opens. The first Done after it, when something has changed, asks about the sheets of the original, and later ones about those of the copy.
- Proof: `screens/editor/everywhere.browser.test.ts`: three sheets updated in one action and restored by one undo; Leave changes none.
- Depends on: E9-28; engine: E7-09 (R27). Size: M.

### E9-30 Insert from a sheet, and merge
- Goal: Choose a sheet, tick sections or steps, choose the place.
- Read first: concept sections 3, 6.4 and 6.5.
- Files: in `screens/builder/`: `insert.tsx` (which sheet), `insert-parts.tsx` and `parts-list.tsx` (what of it, and where), `use-parts.tsx`, `use-choosing.tsx`,
  `use-inserting.tsx` (what happens), `use-openable.tsx` and `section-list.tsx` (the line "From ..."). `engine/insert-choice.ts` (what is ticked),
  `engine/insert-parts.ts` (reading the source, inserting). `screens/collection/candidate-list.tsx` is the one list of sheets, for this and for collections.
- The engine had all of it: `insertSections` (E7-08) gives an asana another id when the same id already means another one here.
- The dialog has an address, `#/sheet/:id/edit/insert`, so Back closes it. It offers the own sheets, those that were received and those of the Library, and never the sheet itself.
- The box of a section stands for its steps, and "The whole sheet" for all sections. **Merging is that one box**, not a command of its own.
  Name, start side and print settings of the sheet that gets the parts stay.
- Single steps come as their section, with its name and its rounds and without the steps that were not ticked. The place is before, between or after the sections, at first the end.
- One insertion is one step for undo, and its message has Undo. The first new section comes into view.
- "From Thursday slow" stands under the name of a section. It leads to that sheet when this device has it, and is plain text otherwise.
  When a section went through several sheets, it names the one it was taken from last.
- A sheet without a step also offers "Start from a ready sheet": the sheets of the Library, with everything ticked. In a new sheet the empty "Practice" goes, because nobody made it.
- An older drawing that cannot be fetched is said, with Retry, and no newer drawing takes its place. When this sheet has another drawing by the same id,
  nothing is inserted and the dialog keeps what was ticked. Otherwise the step comes along without a figure, as it stands in its own sheet.
- The sheet is read once when it is chosen. What another tab does to it afterwards does not change what is ticked.
- Proof: merging two sheets with different embedded variations under one id draws both correctly; the section shows its origin.
- Depends on: E9-24; engine: E7-08 (R23). Size: M.

## Part: Sharing, origin, import

### E9-31 Link codec
- Goal: Packing and reading of the one link form, budget constant.
- Read first: concept sections 3, 4, 6.6 and 6.7.
- Files: `share/codec.ts` (the form of a link, the budget, why one cannot be opened), `share/pack.ts` (a text as characters of an address,
  and back), `engine/link-text.ts` (what of an asana or a sheet travels); `tests/shared-documents.ts`; `codec` in `MODULES` of `tests/browser/setup.ts`.
- How a screen uses it: `packLink(source, home)` takes what a session takes, `{ text, base?, bases? }`, and the address of the Studio without its
  hash; it gives `{ link }`, or `{ fault: { code: 'too-long' } }`, and then there is the file. `readLink(link)` takes a whole link or
  `location.hash` and gives `{ text, document }` or a `fault`:

  | Code | Meaning | What helps |
  |---|---|---|
  | `other-form` | no link of this Studio: another address, or a form that is not read, such as `#/s/` and `#/p/` | ask for a new link |
  | `earlier` | the document inside has an earlier format version | ask for a new link |
  | `newer` | the form or the format is newer than this Studio | update the app |
  | `damaged` | a part is missing or was changed on the way | copy the whole link again |
  | `too-large` | more than any link of ours holds | ask for the file |
  | `format`, with `problems` | it came as it was sent, and is no asana or sheet | ask for a new link |

- Decided: **packed with `deflate`, not `deflate-raw`.** It ends with a checksum and costs 8 characters. Measured with the link of the Primary sheet, every
  character changed in two ways: without the checksum 5,254 of 6,430 changed links unpacked to another text, with it 0 of 6,446.
- Decided: **the text is the YAML of `serializeDocument`**, so a link and a file have one writer and one reader. The same document as JSON is 5 to 11
  characters longer for the four bundled sheets.
- Decided: **an asana travels whole**, also when it is a variation, as in a file. It then needs nothing from anywhere. That is about 1,200 characters
  in place of 230. The base goes to the end of `derivedFrom`; the hash stays the same. What is lost: with the reader it is no variation of the
  library asana any more, so E9-36 has no newer drawing to offer for it.
- Decided: **a sheet travels as `packSheet(..., 'pins')` makes it.** A variation stays one when its base is in the library now. One of an own asana,
  or of a library asana that was redrawn since, is written out whole. An asana that no step names stays behind.
- What travels, at every level (sheet, sections, steps, asanas):

  | Field | Travels | Why |
  |---|---|---|
  | everything that counts for the hash: names, figure, cues, notes, print settings, `description`, `footer`, `source` | yes | it is what is shared. Leaving the notes out is a choice in E9-32, before the link is made |
  | `by` | yes, but not of an asana that is the Library's by its hash: the link has only the hash of it, and the file has it whole | the teacher typed it to be named |
  | `derivedFrom` | the same | credit must not disappear on the way (concept, section 2). It names the parents, own ones too, so E9-32 shows it |
  | `updated` | no | the reader decides by the hash; the day of the last change is nobody else's business |
  | `review` | no | how far the author was with checking the drawing |
  | `x-` keys | no | no screen shows them, so nobody can know that they would go along |

- Decided: untrusted input. The data may have 8,000 characters before it is unpacked and the text 40,000 bytes after; unpacking stops there. A sheet
  that uses the whole budget has less than 30,000 bytes. Base64url in one spelling only, UTF-8 without errors, nothing trimmed or repaired.
- Corrected: this ticket first said that the worst text keeps the reader of the engine busy for 9 seconds. It was worse: a list of 25,000 numbers in place of
  asanas, which fits into a link of a few hundred characters, took 1.6 s with 10,000 bytes, and that grew with the square of the size, so about 40 s with 50,000.
  Now the time grows with the size. Of 51 sorts of text the worst for our own code takes 0.4 s with 40,000 bytes, on an M-series Mac busy with other work; 40,000 commas take
  0.7 s, all of it in the YAML library. What was changed in
  `packages/engine/src/format`: only the first ten different misspelled words of a document get a suggestion, and no word above 50 letters; each map of a
  document is gone through once and not again for each of its problems. All problems are still told. `hostile-text.test.ts` compares two sizes.
- The packed bytes are not the same on every machine: the Primary sheet of the first measurement had 3,258 characters from Node 26 on a Mac and 3,153 from Node 22 and from
  Chromium on arthur2. It does not matter: the text is the same, every one unpacks all of them, and nothing compares links. Only a sheet within a few
  percent of the budget can get a link on one device and none on another.
- Measured, whole links: the bundled sheets 954 to 4,375 characters (the Primary sheet had 3,258 before E6-15 put its missing steps in); the 108 bundled asanas 706 to 1,239; all 108 in one sheet with a note on every step
  7,725; a sheet with 14 whole own asanas and notes 7,754, with 15 it is too long.
- With 114 asanas (E6-16) the whole Library in one sheet with a note on every step is 8,159 characters: too long for a link, so
  the Studio offers the file. 111 fit. The budget stays, because it is there for the messengers; the test counts with 100 asanas now.
- The codec fetches nothing. Older drawings that a sheet names are fetched by E9-33, which has to draw them; see there.
- **Messengers: from documentation only, NOT tested on devices** (looked up on 2026-12-26):

  | Messenger | What is documented | 8,000 characters |
  |---|---|---|
  | Telegram | up to 4,096 characters; a longer message is split into several ([Telegram's suggestion tracker](https://bugs.telegram.org/c/1423)) | the link is cut, by this text |
  | WhatsApp | 4,096 characters for messages of the business API ([Meta](https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/text-messages.md)); no official number found for the app | unknown |
  | Signal | 64 KiB in all, what is longer than the inline part goes as an attachment ([source of the Android app](https://github.com/signalapp/Signal-Android/blob/main/app/src/main/java/org/thoughtcrime/securesms/util/MessageUtil.kt)) | should pass |
  | Threema | iOS splits "very long messages"; no number given ([Threema 3.0.5](https://threema.com/en/blog/threema-305-for-ios)) | unknown |
  | iMessage, mail apps | nothing official looked up | unknown |

  Chrome itself takes addresses up to 2 MB ([Chromium](https://chromium.googlesource.com/chromium/src/+/main/docs/security/url_display_guidelines/url_display_guidelines.md#url-length)).
  A link that was cut opens as `damaged`, never as half a sheet.
- **Open for Franz:** (a) send a link of about 7,700 characters and one of about 4,400 through WhatsApp, Telegram, Signal, iMessage and mail on real
  devices, and write the result into the table; (b) then decide about `LINK_BUDGET`. The assumption of the concept does not hold for Telegram.
  4,000 would be safe there, but then the bundled Primary sheet, 4,375 characters, gets no link and only the file. The number can go down at any time: what the reader takes is a constant of its own.
- Proof: `share/codec.test.ts`: round trip of the four bundled sheets and every bundled asana, the largest sheets, cut, changed and hostile links; a link in
  an old form is `other-form`, for which E9-33 has the words. `engine/link-text.test.ts`: the same drawing for somebody without the sender's asanas,
  and what travels. `npm run test:browser`: packed in Chromium and read in Node, and the other way round. The messengers: see "Open for Franz".
- Depends on: E9-03; engine: E3-04 (R1), E7-09 (R26). Size: M.

### E9-32 Share dialog
- Goal: What is included, Send link, Send file, without notes, and the file offered when the link is too long.
- Read first: concept sections 3, 4, 6.6 and 6.7.
- Files: `screens/share/`, `engine/included.ts` (what goes along, read from the text that travels), `engine/link-text.ts` (the text of a file, beside that
  of a link), `share/parcel.ts` (link, file and what is in them, with and without notes), `share/hand-over.tsx` (the browser's share dialog, clipboard and
  download), `styles/share.css`.
- How a screen uses it: `<ShareDialog name source onClose>` with a preview as its children. `source` is what the store or the library gives, for an asana and a
  sheet alike. The dialog has the address `.../share`, so Back closes it. A screen with an open session calls its `save()` before.
- Decided: **"What is included" is read from what travels**: everything from the text of the link, and people and parents from the file too. The link can name an asana of the Library
  by its hash alone, and no hash counts `by` and `derivedFrom`, so only the file has them then. It counts asanas, those that are not in the Library, and notes, and it names the parents
  (`derivedFrom`, and the base of a variation), every person (`by`, at every level), which texts there are, and the file. A test goes through the schema
  of the format and fails on a free text that the dialog does not tell of, so a new field cannot travel unseen.
- Decided: **"2 of them not in the Library", not "2 of your own"** as in the concept and the mockup. A received sheet has asanas of somebody else, and nothing
  in the data says whose they are.
- Decided: the name of the file is the id, and the dialog shows it. An id keeps the first name of a sheet after it was renamed, so somebody sees it
  before it goes. **Open:** the same is true of the ids of own asanas in a sheet, and nothing shows those.
- Decided: a file for somebody else says what the link says. Keys of other programs, `updated` and `review` stay here, for the reason given in E9-31. All
  asanas are whole in it.
- Decided: "Include notes" is about the notes of steps. It is there only when a sheet has some. Without them it is the same sheet with another hash, so it keeps
  its id: whoever gets the full one later is asked what E9-34 asks for a newer version. Cues and descriptions stay, and the dialog names them.
- Decided: **the share dialog of the device always gets `name.sheet.yaml.txt`**, and Download gives `name.sheet.yaml`. The concept wanted to ask the browser
  first. Chromium answers `canShare` without looking at the type of the file and refuses a `.yaml` only after the tap
  ([canShare](https://chromium.googlesource.com/chromium/src/+/main/third_party/blink/renderer/modules/webshare/navigator_share.cc),
  [the types it lets through](https://chromium.googlesource.com/chromium/src/+/main/chrome/browser/webshare/share_service_impl.cc)). Read on 2026-12-26, not tried on a phone.
- Decided: link and file are made when the dialog opens, both with and without notes. A browser opens its share dialog only right after a tap, and what was
  packed before a change is never handed over.
- Where the device has a share dialog: Send link, Send file, and Copy link and Download file in a row below. Elsewhere Copy link and Download file are the
  two large buttons. A cancel says nothing. A refusal is said with the words of the browser, and the link stands in a field to copy by hand.
- Decided: the two figures at the top are 96 px high and not as large as in the mockup, which has neither the list nor the direct commands. With larger
  ones what goes along was below the edge at 1280 x 800. "Include notes" stands beside the heading, not below the list, so that a low window shows the
  choice too. Why there is no link stands above the buttons for the same reason. On a laptop the two large buttons stand side by side.
- `fileText` packs with the older drawings that the pages show, and fetches them (`siteVersions`) when they are not there yet. Only a sheet with a drawing that nobody can get has a link
  and no file.
- The bundled Primary sheet has 4,375 characters as a link since E6-15 (measured with Node 26), so Telegram would cut it. See "Open for Franz" in E9-31.
- Proof: `share-dialog.browser.test.ts`: a sheet over the budget offers only the file and says why, and the CLI prints the file; a copied link is read in a
  browser with an empty store; the server is asked for the files of the Studio and nothing else. `included.test.ts` and `parcel.test.ts`: what is told is what travels.
- Depends on: E9-23, E9-31. Size: S.

### E9-33 Receive screen
- Goal: Link, file, paste or drop leads to a view first; Make my own, Keep, Print.
- Read first: concept sections 3, 4, 6.6 and 6.7.
- Files: `screens/receive/`: `received.tsx` (the view), `commands.tsx` (Keep, Make my own, what is here already), `load-received.tsx`, `import.tsx` (the page
  Import), `words.ts`; `share/given.ts` (a file or a paste), `engine/received.ts` (what came, with the bases of its variations), `engine/versions.ts`
  (older drawings), `ui/file-area.tsx`, `styles/receive.css`; `tests/site.ts`.
- Decided: **a link opens its view, and a good link that is pasted leads to the same address.** A file or a text has no address: it is shown in the page Import, and a
  reload empties that. Nothing is stored before Keep or Make my own. Keep stays on the page, which says then "This sheet is in My work. Open it".
- Decided: **an asana is shown large with its cues**, and Make my own opens the variation as it does on the page of an asana (`openVariation` of E9-12).
  What is here already has "Open it", for an asana too.
- Decided: **older drawings.** `drawableSheet` and `readSheet` draw with what is here, and only when that fails `siteVersions.bring(sheet)` fetches what `missingVersions` lists.
  So every sheet gets them, also the covers in My work. A drawing counts only when its hash is right, and it is fetched once in a page. A 404 is final, and the step says that
  nobody has the drawing. Everything else names the asana and has Retry. A variation whose base cannot be fetched is needed for the hash, so then the whole sheet waits for Retry.
- Decided: a sheet that names an asana without its drawing and without a hash is refused with the name of the asana, also when the receiver has one with that id.
- Decided: **a pasted text is a document when it reads as one** (`isDocumentText` of the engine), however it is written, and then no link in it counts. Only a link alone or a message
  around one leads to a link.
- Decided: one file at a time. It is known by its content and not by its ending. What is here already, and how large a file may be: E9-34.
- Left for E9-36: `versions.bring` is the fetching. The fetched drawings live as long as the page, so a kept sheet with an older drawing shows a gap when it is opened offline.
- Decided: **what only arrived can be printed**, from a link, a file and a paste alike. The preview is that of every other sheet (`PrintedPages`), in the place of the view
  (`arrived-print.tsx`). What came is stored nowhere, so it has no address, but an entry in the history (`ui/use-page-over.tsx`): Back leads to the view, and a reload shows that.
  Share is there as soon as the sheet is kept: its address has the id of a stored sheet.
- The builder and the print preview fetch older drawings too (`found-asanas.ts` takes the same `versions`). Make my own of a sheet opens the builder since E9-24.
- Decided: a tap on a figure opens the asana as the Library has it now. When the sheet has another drawing, the address is `#/asana/<id>/other-drawing`, and the page says so above the
  asana. To show the older drawing on that page was the other way. It would need a second kind of asana there, for Make my own, Share and the variations, and the figure in the sheet is large already.
  An asana that the Library no longer has opens nothing.
- A drawing that is wrong is asked for once more past every cache, and the worker keeps that answer instead (E9-41).
- Proof: `screens/receive/receive.browser.test.ts`: with a half-finished own sheet on the device, opening a link changes no stored object until a button is tapped; Keep, Make my
  own, what is here already, an older drawing with and without a connection, a cut link, file, paste and drop. `engine/versions.test.ts`, `engine/received.test.ts`,
  `share/given.test.ts`.
- Depends on: E9-23, E9-31; engine: E3-20 (R4). Size: M.

### E9-34 Import decisions
- Goal: The table in section 3 as a pure function, plus the conflict list.
- Read first: concept sections 3, 4, 6.6 and 6.7.
- Files: `remix/import.ts` (the table: `decide`, `outcomeOf`, `changeFor`), `engine/received-file.ts` (a file with several documents), `engine/differences.ts` (two versions
  in words); in `screens/receive/`: `conflicts.tsx` (a question), `received-file.tsx`, `rows.tsx` and `load-file.tsx` (the list for a file), `use-storing.tsx` (the one way into the store).
- Decided: **the table has two rows more.** The Library has another version with this id: the new one is kept beside it with an id of its own, because it would hide the one of the
  Library. My object with this id cannot be read: it is named and left as it is.
- Decided: **the history in a backup counts only for the document that its list means.** When the hash of a document is another one, somebody changed the file by hand, and it is asked about
  as if both had changed (`earlierOf`).
- Decided: **a backup that does not know mine asks as if both had changed**, also when mine was received and never changed. It says nothing about which one is newer.
- Decided: **what is kept beside another one** gets a new id, the name with "(received)" and a line in `derivedFrom`. So the same link asks again when it is opened again.
- Decided: a file with one asana or one sheet is shown like a link. One with several is a list, questions first, with one Import for all of it: one transaction, everything or
  nothing. A document in another version of the format refuses the whole file, also when the version stands in quotes or the document breaks off further down. One that is damaged is named and left out, and the others can be imported.
- Decided: a file has at most 3,000,000 bytes. A backup of 150 asanas and 50 sheets has 1,485,096.
- Decided: a file that is dropped while Import shows another one takes its place, with questions of its own. One that cannot be opened gives its reason, and the other one stays.
- Proof: `remix/import.test.ts`: one test per table row. `screens/receive/import.browser.test.ts`: after "Take theirs" the old version is under Earlier versions; nothing is stored
  before Import; without room nothing is stored and it says so; importing twice changes nothing; Do the same for all; a drop on something shown.
  `engine/received-file.test.ts`, `engine/differences.test.ts`.
- Depends on: E9-33; engine: E3-11 (R5), E7-08 (R25). Size: M.

### E9-35 Origin and compare
- Goal: Trail, before and after, differences in words, Go back to the original, and Earlier versions with Restore.
- Read first: concept sections 3, 4, 6.6 and 6.7.
- Files: `screens/origin/` (`origin-page.tsx`, `origin-view.tsx`, `load-origin.tsx`, `side-by-side.tsx`, `earlier-versions.tsx`, `use-steps.tsx`, `words.ts`), `engine/origin.ts` (the trail, and what "the original"
  is), `remix/go-back.ts`, `styles/origin.css`.
- "From Hatha Beginner Flow" leads to the trail in every view and in the builder, whether the parent is here or not. The trail links the parents that are here. A sheet
  that came by a link and is not stored has no page of its own, so there the line is plain text until Keep.
- Decided: **the original** of a variation is the asana it says the difference from, also for a variation of a variation: that is what comes back when all differences go, and the
  variation always brings it along. For a sheet, and for an asana that is written whole, it is the nearest parent.
- Decided: a parent is compared only in exactly the version that the copy names by its hash: the present one, one under Earlier versions, or the one of the Library. When nobody
  here has that, the page says so and compares nothing. An older version of a Library asana is not fetched for this; E9-36 can do that.
- Decided: a variation does not always name its base in `derivedFrom`, so `trailOf` puts it at the end.
- Decided: **Go back** leaves the id, the name, the author and the trail, and is for asanas and sheets. So the list holds only what it takes back, and another name alone
  is one sentence and no command. The state before becomes an earlier version in the same step of the store, and Undo puts it back. What was received has no command: it is never changed.
- One scale and one floor: `Figure` takes `beside`, the views it is compared with (`togetherOf` in `engine/frame.ts`). `SideBySide` in `screens/origin/side-by-side.tsx` does it for
  two versions, and both are seen from the camera of the first. The question in `screens/receive/conflicts.tsx` uses it too.
- For E9-36: `<SideBySide place="tile" sides={[{ label, work }, { label, work }]} />` takes any two asanas or sheets, stored or not; `work` is what `listWork` gives of a source with its hash
  (`picturedAsana` in `engine/origin.ts` makes it from a text). `TrailScreen` in `screens/screen.tsx` is the place for the review pages.
- **Earlier versions** are on the page Origin, after the trail: the last 20 of an object (`KEPT` in `store/versions.ts`), the last one first, each with its day and time, its figure or cover, and
  what is different from now. The page of an asana or a sheet has the link "Earlier versions" as soon as it was changed once. It leads to `#/asana/:id/versions` or `#/sheet/:id/versions`,
  which is the same page with the focus at the list.
- Decided: **Restore** is one step of the store. The present state becomes an earlier version. Undo puts it back, with the versions there were (`take-back` of E9-05), after Go back too.
  A version that says what the present one says is not listed.
- Decided: a version knows whether it was made here or received. After "Take theirs" the object is a received one, and with Restore it is the teacher's own again.
- Decided: received objects have the list too, because Import says so when a newer one replaces them. A backup brings only the hashes of versions, and then the page says that none is here.
- Proof: `screens/origin/origin.browser.test.ts`: a copy of a copy shows two parents in order, also when neither is on the device; going back keeps the version before.
  `screens/origin/versions.browser.test.ts`: Restore brings back exactly the text of a version, keeps the present one, and can be undone.
- Depends on: E9-12, E9-23; engine: E3-19 (R8), E7-08 (R25). Size: M.

### E9-36 Newer drawing available
- Goal: Notice, side-by-side review, use new or keep, for sheets and variations. And **Earlier versions**: the last 20 of an own asana or sheet, dated, each with Restore.
- Read first: concept sections 3, 4, 6.6 and 6.7.
- Files: `engine/newer.ts` (finds a newer drawing), `engine/take-newer.ts` (shows it beside the old one, and takes it with `setPins`), `remix/pins.ts` (the two answers as changes of the store),
  in `screens/origin/`: `load-newer.tsx`, `newer-notice.tsx`, `review-view.tsx`. `earlierHashes` in `engine/read-library.ts` comes from `revisions/index.json` of the library.
- The notice is on the page of an own asana, of an own sheet and on Origin. Review is `#/asana/:id/review` or `#/sheet/:id/review`. A sheet and a variation keep the drawing they were
  made with until Use new, and only then the hash changes. Use new is one step of the store with Undo, and the state before is an earlier version.
- Decided: **newer is only what comes after in the history of the same asana.** The library gives the hashes it had before, an own asana its `earlierHashes`. A hash that nobody here knows
  is not older: it may come from a later Studio, or be an asana that was changed in one sheet alone. So `outdatedPins` of the engine, which takes every other hash for older, is not used.
- Decided: **an own asana counts as one of the library does**, for the variations of it and for the sheets that carry it, and so does a received one that was replaced by a newer one.
  E9-29 asks "Used in N sheets" at the moment of the change; whoever answers Leave finds it here later. `withNewer` does the change of one sheet for it.
- Decided: **an original that was deleted, or is a variation by now, has no newer drawing.** Nothing is asked, and the variation goes on with the text of its base in its own record.
- Decided: **versions that are not there offline.** The base of a variation and an asana that a sheet carries are always there. A drawing of the library is fetched as in E9-33, and the worker
  keeps it from then on, so opening a sheet stores nothing more. When it cannot be had, Review says so, leaves its place empty and offers Retry. Use new can still be chosen.
- Decided: **Keep** is remembered in the record of the object on this device (`declined`), for this asana and this newer drawing. The next newer one is asked about again. It is no change:
  text, hash, day and versions stay, and it is not in a backup. Review still offers Use new.
- Decided: what was received has no notice, because it stays as it came. After Make my own the copy has it.
- The body check of the result says only what a body cannot do, with the sentences of E9-20. The other findings of `validatePose` are about how a file is written.
- Left for E9-26: the builder has no notice yet. `<NewerNotice kind="sheet" id={id} />` is all it takes.
- Proof: `screens/origin/review.browser.test.ts`: with an older version of the library, a sheet draws the pinned one until "Use new"; the hash changes only then.
- Earlier versions, found missing by the review of E8, is described at E9-35. Proof: `screens/origin/versions.browser.test.ts`, among others that a version of mine is mine again after a
  received one had taken its place.
- Depends on: E9-35; engine: E7-09 (R27), E2-06, E6-18 (R28). Size: M.

## Part: Paper, safety, finish

### E9-37 Print preview
- Goal: Real pages, options, fit to one or two pages, Print.
- Read first: concept sections 5, 6.8 and 10.
- Files: `screens/print/` (`print-preview.tsx`, `print-tools.tsx`, `use-print.tsx`, `use-print-choices.tsx`), `engine/print-choices.ts`, `ui/paper-desk.tsx`,
  `ui/use-desk.tsx`, `ui/zoom.ts`, `styles/print.css`, `screens/sheet/not-opened.tsx`.
- Decided: choices for an own sheet are stored in it through a `Session`. For a sheet of the library or a received one they count for this print only, and
  the screen says so. A session would store a copy with the first choice, and nobody who wants Letter once has asked for a second sheet in My work
  ("nothing changes behind your back"). Make my own is the way to choices that stay.
- Decided: choices that cannot be stored when somebody leaves bring the preview back with them, with the reason and Retry, as in the builder (`open-print.tsx`, `screens/work/leaving.ts`).
- Decided: 100 % is the size at which the smallest letters have 16 px, and nothing is smaller. An A4 page is then about 1200 px wide, so it is moved in its
  window at 1280 and at 1440 px. "Fit page" stops at 100 % and says why the page is still larger than the window.
- Decided: a sheet that needs more pages than chosen cannot be printed with the command until it is on Free or fits. The browser's own menu still prints what is seen.
- Decided: "Breaths and sides" stands for `show.breath`, `show.count` and `show.side` together, and is mixed when a file has only some of them.
- Found: a printer is narrower than a laptop, so `useWide` turned the pages into the reading list while they were printed. It ignores the paper now.
- Found later, by a test of the review of E8: `useWide` missed a window that changed between the first drawing and its effect, and a laptop kept the list of a phone. It looks again when it begins to listen.
- Found: A4 on its side is 209.9 mm high in Chromium and the picture 210 mm, which printed an empty page after each page. The printed picture is two pixels
  narrower than the paper, so its scale is 99.8 %.
- Left for E9-38: PDF, PNG and Files stand beside Print in `.print-bar`. Choices of a sheet that is not one's own are only in `usePrintChoices`, and an
  export has to take the sheet from there.
- Proof: Hatha Beginner on "Two pages" has two pages in A4 and in Letter; Ashtanga Primary, which has 89 steps since E6-15, says that it needs three
  (this proof named Primary while it had 50 steps); the printed PDF of the test browser has the right page size and vector paths.
- Depends on: E9-23; engine: E0-05 (R12), E7-02, E7-07 (R20), E4-13 (R22). Size: M.

### E9-38 Export
- Goal: PDF, PNG per page, SVG, PNG and YAML of an asana, full `.sheet.yaml`.
- Read first: concept sections 5, 6.8 and 10.
- Files: `share/export.ts`, `share/picture.ts` (SVG to PNG), `share/file-name.ts`, `share/save-file.ts`, `engine/pdf.ts`, `engine/asana-file.ts`, `screens/export/`,
  `screens/print/print-bar.tsx`, `styles/export.css`.
- While a session is open, call its `save()` before anything is shared or exported (E9-32 too). Then that state is a version, and
  an old file that comes back is known as old.
- Decided: PDF and PNG are made from the very pages of the preview (`svgToPdf`, not `sheetToPdf`), so they cannot differ from it. Like Print they wait until a sheet that
  needs more pages than chosen is on Free or fits. The sheet file does not depend on that. A command that comes before the pages have followed a choice counts for
  that choice, and makes no file when the sheet does not fit it.
- Decided: the PDF writer (619 KB, 245 KB gzip) is loaded with the first PDF. Its four fonts are those the page has already. Without a connection the bar says so and has Retry.
- Decided: Retry makes the file of what is on the page at that moment. It is not there while the sheet has more pages than chosen.
- Decided: PDF, PNG and SVG are named by the title ("Hatha Beginner Flow, page 2.png"), with umlauts and Sanskrit letters. YAML is named by the id (`hatha-beginner.sheet.yaml`),
  as in the library. What Windows or macOS refuses becomes a space, and a name that Windows keeps for a device gets `_`.
- Decided: a PNG has 300 dots per inch, for A4 2480 by 3508 pixels. Several pages are saved one by one, because browsers ask or keep only the last when a page saves several files.
  A picture that the device cannot hold is an error with words, never an empty file.
- Decided: choices for one print are in the sheet file too. Without any, the hash is that of the library.
- Found: headings on a page are Bold, and the Studio had no Bold, so the browser drew Semibold there, which is narrower than what was measured. `PAGE_FACE` in `engine/typeface.ts`
  is loaded with the first page that needs it (428 KB).
- Found: a canvas rounds the widths of letters to whole pixels of the size asked for. Words of a PNG are set in their final size, or the letters stand unevenly.
- `AsanaExport` in `screens/export/asana-export.tsx` takes the `FigureView` that is seen and the asana as the store or the library has it, and offers SVG, PNG and `.pose.yaml`.
  It stands in the dialog of the route `asana-export` (E9-09).
- Proof: text search in the PDF finds `Vīrabhadrāsana`; an exported file is added to the store of an empty device and has the same hash (the import screen is E9-33 and E9-34).
- Depends on: E9-37; engine: E7-10 (R21), E7-09 (R26). Size: M.

### E9-39 Backup and restore
- Goal: One file, age display, reminder, restore through the import rules.
- Read first: concept sections 5, 6.8 and 10.
- Files: `engine/backup-file.ts` (the text of the file, and the keys of the Studio in it), `share/backup.ts` (makes the file and reads it back), `store/backup.ts` (which
  backup is the last one), `store/backup-age.ts` (its age, and when one is due), in `screens/my-work/`: `backup-line.tsx`, `use-backup.tsx`, `backup-words.ts`; `ui/painted.ts`.
- The way back is Import of E9-34, and there is no other one.
- The file holds the documents of all objects, then every `base` and `bases` that is not among them with the same hash, each once. So a variation comes back with
  its hash when its original was changed or deleted. It is made with full storage too, because it only reads. The note of its day needs a little room; when there is none, the
  file is saved all the same and My work says that it still shows the age of the one before.
- `makeBackup` reads the text back with `readBundle`, as Import does. The list in the file has the hash of each record, so anything that is missing or different
  is a problem, and then nothing is saved and the reason is said.
- Whoever changes what a hash is made of (section 12 of the format) after the first deploy has to know: the records keep their old hashes, and then no backup can be made. Before 1.0 the database is cleared by hand.
- Decided: **no backup is larger than `LARGEST_FILE`** (3,000,000 bytes, now in `engine/received-file.ts`, the one constant for Import and backup). A larger one is not saved, and My
  work says so. It is not cut into several files, because browsers ask or keep only the last when a page saves several (see E9-38), and somebody could lose one. 150 asanas and 50 sheets with 12 whole
  asanas each have 1.49 MB; a sheet that pins the asanas of the Library is far smaller. Whoever raises the limit measures the reading first: those 1.49 MB took 2.8 s on a laptop.
- Decided: **Recently deleted is not in the backup**, and neither are the texts of earlier versions (their hashes are). The list in the file says what belongs to somebody, so on every
  device Import would bring back what was thrown away. The page Recently deleted says so. What was in a backup before it was deleted is still in that file.
- Decided: **review point (b) has no subject any more.** The new store has no unsaved work: a session stores each change under the id of its object within half a second, and the backup
  is made from what is stored. A document is matched by kind and id, never by its content: a test restores two asanas that are alike beside each other. When a restore replaces an object
  that is open in another tab, the work there goes on in a copy (`moved` of E9-05, tested there).
- Decided: an object that was received is received again after a restore (`x-received: true` in its item). Before, it counted as made here, and its first change
  would have changed what somebody else sent instead of making a copy.
- A record that nobody can read stands as it is stored under `x-unreadable` in the header. Import names it and leaves it in the file.
- Decided: a changed object is one whose hash is not the one in the last backup. Deleting is no change, because the file still has the object. Without a backup every object counts, and the
  30 days count from the oldest. After 30 days the reminder comes also when nothing has changed, as the concept says; then it asks whether the file is still there.
- Decided: an imported backup counts as the last backup of this device, unless a later one is known. Otherwise a new device would ask for a backup of what just came out of one.
- The browser does not say whether somebody has cancelled the saving, so the backup counts as made when it is handed to the browser.
- A pin in a sheet becomes the whole asana when the file has exactly that one as the base of a variation. The hash is the same (E9-34 does it, because a sheet leaves its file).
- Proof: `screens/my-work/backup.browser.test.ts`: back up, clear the browser, restore: all ids and hashes equal; restoring twice changes nothing; full storage on both sides; the
  reminder. `engine/backup-file.test.ts`, `share/backup.test.ts`, `store/backup-age.test.ts`.
- Depends on: E9-11, E9-34; engine: E3-20 (R4). Size: M.

### E9-40 Keep the data on the device
- Goal: Persistent storage request, iPhone home screen page before the first own object.
- Read first: concept sections 5, 6.8 and 10.
- Files: `store/persist.ts` (the request), `store/first-object.ts` (whether this is a tab on an iPhone, and the wait before the first object), `ui/install.tsx`, `styles/install.css`,
  `screens/my-work/backup-line.tsx`.
- What Safari does, by WebKit's own words: all storage that scripts can write, IndexedDB and the worker included, is deleted after seven days **of Safari use** without a click, a tap or a
  key on the site; scrolling is none. So days on which nobody uses Safari do not count, and the page says "7 days in which you use Safari". Web applications on the home screen are exempt, and their
  data is apart from Safari's. https://webkit.org/tracking-prevention/ and https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/
- The two steps are those of Apple's guide, where Share is in the page menu: https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/ios. In other versions it is a button of its own, so the page names both places.
- Decided: no user agent is read. `navigator.standalone` is false in a tab on an iPhone or iPad, true on the home screen, and missing in other browsers.
- Decided: the store waits, not each command. Whatever adds the first object of this device, "Make my own", "New sheet", "Add to sheet", Keep or Import, shows the page before anything is written, and
  so does a command that is built later. After "Not now" there is an object, so the page does not come again and nothing has to be remembered. Only when nothing is left on the device, the next object is a first one again. Closing the page is "Not now".
- Decided: the browser is asked for persistent storage with the first object of a visit, once. Some browsers ask the teacher, who then knows what for. Others decide by themselves, some by how much the site
  is used, so another visit may ask again. Safari grants it by rules of its own, such as for the home screen: https://webkit.org/blog/14403/updates-to-storage-policy/. A refusal is not shown: nobody can do anything about it.
- Decided: "Not now" leaves a warning in the line of the backup until this device knows of one. Then the line shows its age, as everywhere.
- Safari on a Mac has the seven days too, and is not asked to install anything. There the reminder of the backup is what helps, as the concept has it.
- Proof: `screens/my-work/first-object.browser.test.ts`, in Chromium with `navigator.standalone` as an iPhone has it: the page shows once before "Make my own"; "Not now" leaves the warning line until a backup exists.
  A real iPhone has to be tried once before E9-44: the page, both steps, and Studio from the home screen.
- Depends on: E9-12, E9-23, E9-39. Size: S.

### E9-41 Offline and updates
- Goal: All library data cached, "New version ready", no reload during an edit.
- Read first: concept sections 5, 6.8 and 10.
- Files: `worker/sw.ts` (the worker, with a `tsconfig.json` of its own because it has other globals than a page), `vite-plugin-offline.ts` (the list of files and
  the manifest, by `vite-plugin-pwa`), `ui/use-new-version.tsx`, `ui/update.tsx`, `styles/update.css`, `store/open-work.ts`, `public/404.html`.
  For the tests: `tests/browser/live-site.ts`, a site that gets another build, or goes away, while pages of it are open.
- **What is there offline:** every file of the build, whichever ticket adds it. The list is made from the folder that was built, so a new chunk, worker or font
  needs no line anywhere. `tests/build.test.ts` compares the two. Left out are the files of the site: schemas, the versions of the asanas, the texts for search engines and the 404 page.
- **The versions under `revisions/`:** the worker keeps each one that a page has fetched, and no other. Only the page can tell whether it is the right one, by its hash. When it is not, the page
  asks again with `cache: 'reload'`; the worker then asks the site and keeps that answer instead. The present drawing of every asana is in the app itself, and
  the old ones become more with every year. So a sheet that was opened once with a connection opens without one. What the screen says about a version that is not
  there is the business of the screen that fetches it (E9-33, E9-36).
- **An update asks the teacher and not the worker.** A new version is fetched as a whole or not at all, and its worker takes over at once. As its page counts only one that starts
  a script of this version and names no file of another one, so no maintenance page is kept as the app. Any other file has to be what its ending says, by its content type, and not
  empty: a text of a login page that came as a font would otherwise break the app until the next version. A new kind of file needs a line in `TYPES` of `worker/sw.ts`. An open page stays what it
  is: it gets the files it was started with from the device, also those the site no longer has. The concept had thought of a worker that waits; then a
  broken version could only be left by closing every tab. Now any reload is of the newest version, and the button "Reload" is only a reload that stores the work before.
- A page asks the worker whether the scripts and styles it was started with are of the worker's version. If not, "New version ready" is shown, in every tab. The files
  of earlier versions go when the only open page is of the present one. An open Studio looks for a new version every hour and whenever somebody comes back to it.
- **Before the reload** `saveOpenWork()` stores what every open `Session` holds. If that fails there is no reload, and the message says so. Work that is kept
  outside of a `Session` has to call `addOpenWork` itself, or it is lost. The builder does so for an asana that waits for a drawing on its way, and then the browser also asks before the window is closed.
  A text that is not valid yet cannot be stored, so `Update` asks `someUnfinished` for it (E9-22). Undo starts anew after a reload.
- **Without the typeface** nothing of the Studio is drawn, and it looks for a new version all the same (`ui/typeface-gate.tsx`). A font that cannot be read is asked for once more past every cache, and
  the worker keeps that answer instead. Retry does the same, and goes to the new version when there is one.
- When the first visit could not fetch every file, the browser forgets the worker. So each look for a new version registers it again.
- The message is at the top on a phone, because editors have their bar at the bottom, and at the end of the rail on a laptop. On a phone the page below moves down by
  its height when it appears, so a drag in an editor (E9-13) takes the place of its stage anew at every event.
- The shared site of the browser tests has no worker, because it would answer before `page.route` can. `ui/update.browser.test.ts` builds four versions of its own.
- Sizes on 2026-12-26, compressed: the first page is 965 KB, of which 759 KB are the four fonts, and 0.8 KB of it came with this ticket. Two seconds later the worker
  loads the other 57 KB. The device keeps 2,569 KB, uncompressed. An update loads only the files that changed.
- Whoever raises the version of the database (`store/db.ts`) once this is live: a tab of the version before cannot store any more from that moment. It needs an answer in that ticket.
- Proof: offline browser test: search, open, edit, preview; after a second build the message appears and the draft survives the reload.
- Depends on: E9-08, E9-23, E9-37. Size: S.

### E9-42 Collections
- Goal: Create, add, order, share as one file.
- Read first: concept sections 5, 6.8 and 10.
- Files: `screens/collection/` (`members.ts`: what the items are on this device; `candidates.ts`: what can be put in), `engine/collection-edits.ts`,
  `engine/collection-file.ts`, `share/collection-parcel.ts`, `remix/import-all.ts`, `styles/collection.css`. For others too:
  `screens/share/what-is-included.tsx`, `screens/object-route.ts`.
- **Stored** as an ordinary object of the kind `collection`, so versions, Recently deleted, autosave, undo and the news between tabs work as for a sheet. The
  database needs no other shape.
- **An item names its sheet or asana by kind and id, without a hash:** it means the thing as it is now, the teacher's own one before the one of the Library. Only a
  collection from elsewhere can have an item with a hash. It is shown when this device has exactly that version, and else "Not on this device in the version that is meant".
  When its file has another version under that id, Import says so and the item goes on naming the one it means.
- **Deleting a sheet or an asana leaves every collection as it is.** Its row keeps its place, says "In Recently deleted" and has Restore; restored in
  either place it is back where it was. After the 30 days the row says "Not on this device". Deleting a collection deletes nothing that is in it, and the message says so.
- **The file holds everything whole**, also what comes from the Library, so it opens on a device with another Library and no item needs a hash. What this
  device does not have is left out of the file and named in the dialog. When a drawing that a sheet uses cannot be loaded there is no file, and the sheet is named. There is
  no link to a collection, and no file that is larger than Import takes.
- **Import** keeps the collection together with what it holds, in one transaction. "Keep both" gives an object another id, and the collection that is stored names
  that one. The hash of the collection as it came then goes to its earlier ones, so the same file is known when it comes again.
- The page is opened, followed, named and left by `screens/work/`, like the builder and the editor. A received collection has no session for changes there (`editing`).
- A received collection stays as it came until "Make my own". The copy names the same sheets and asanas; they are not copied.
- **Order:** as in the builder (E9-26, `ui/use-reorder.tsx`): the grip for a finger and a mouse, with a blue rule where the row lands, and Select with Move up and Move down for the keyboard and for several at once. The
  grip is hidden from screen readers. Escape gives a drag up.
- Adding is a dialog with an address of its own, `#/collection/:id/add`, so Back closes it. A check puts something in at once, and a second tap takes it out.
- The rows have the thumb of every other list and not the larger sample of the design's table of places, so that a list of sheets looks the same wherever it stands.
- **A backup** holds the collections as documents like all others, with their earlier hashes, and Import plans all of it together with `planAll`. An item keeps what it says
  about a version, because the backup is the device as it was. Tests: `remix/restore.test.ts` and `screens/my-work/backup.browser.test.ts`.
- **Decided: a collection has no Origin page.** The design (06) and E9-35 know the trail of asanas and sheets, and Go back is only for those. The collection says "From" and the name
  under its title, which leads to the other collection when that is on this device; the row in My work says it in plain words. Two versions are compared in Import, in words.
- Proof: a collection with 2 sheets and 1 asana arrives complete on an empty device.
- Depends on: E9-11, E9-34; engine: E3-20 (R4). Size: S.

### E9-45 Settings: figure style
- Goal: A Settings screen, reached from My work, where the teacher picks the figure style from small real
  previews (Hand-drawn is the default), and the default paper size and start side for new sheets.
- Read first: concept section 6.10; `docs/design/README.md`, the settings screen.
- Files: `engine/settings.ts` (what may be chosen, and reading a record), `store/settings.ts` and `store/chosen.ts` (the record, and what counts now on the screen),
  `screens/settings/`, `remix/settings-import.ts`, `styles/settings.css`.
- The styles, their order and their names are the engine's `STYLE_IDS` and `STYLE_NAMES`. The settings of a new device are what the engine takes for a sheet that says nothing.
- Decided: **a sheet is always drawn in its own style, and a sheet that names none is hand-drawn.** The style of the settings is that of every figure outside a sheet, and `newSheet` writes it
  into the sheet with the paper and the start side. It cannot be the style of every sheet that names none: `stick` is a default of the format, so a sheet that says it and one that says nothing have the
  same text and the same hash (section 12), and a sheet that its teacher set to Hand-drawn would be ruled for somebody else. This replaces the note of E9-11 about covers. So the bundled sheets stay
  hand-drawn, and a copy of one stays what it was.
- Decided: a record is read as a whole or refused as a whole. A style, a paper, a side or a field that this Studio does not know is an error on every page, with the way to Settings. The record stays as it is until
  somebody chooses again, also in a backup.
- Decided: **the settings of a new device count only on a device where nobody has chosen.** When the record is refused, or the store does not answer at the start of a visit, there are no settings and nothing takes
  their place: a figure outside a sheet is not drawn and keeps its place, "New sheet" and an asana for a new sheet say the error and store nothing, and there is no SVG or PNG of an asana. Sheets have their own style
  and are drawn. An asana still goes into a sheet that is there. Whatever draws needs a style by its type (`StyledView`), so a place that forgets it does not compile.
- Decided: for a refused record, Settings shows as chosen what is right in it, and asks for the rest in one line. One tap is enough when only the style is wrong. A record with a field that nobody here knows comes
  from another Studio, where the others may mean something else, so of that one nothing is shown as chosen. Only a whole record is stored: until then the choices are on the page alone.
- Decided: when the store does not answer at the start, the message has Retry, and Settings offers no choice, because it would write over what nobody could read. When it fails later in the visit, the settings
  that were read stay in use, and Settings says why it could not read them again.
- The key below a figure names its colours, so it says dark blue and light blue in Ruled, with samples in the engine's two blues (`SIDE_NAMES`, a line for each style of the engine).
- A figure waits for the settings, so none is drawn in one style first and then in another.
- In a backup they are the key `x-settings` of the header, as they are stored, and only when somebody has chosen something. Import takes them on a device where nobody has chosen, and says which they are. The store looks once more in the step that writes them (`takeSettings`), so a choice made meanwhile in another tab stays.
  A choice of this device is never replaced: Import says that it stays, and what the backup has. Settings it cannot use are left out with the reason. They are stored after the sheets and asanas; when that
  fails, the result says so, and that they have to be chosen again.
- The store `settings` is in version 1 of the database, so a database from before is cleared by hand.
- For E9-13 and E9-35: `Figure` takes the style of the settings by itself. Whatever draws without it reads `chosenStyle` of `store/chosen.ts`, as the asana view does for 3D and for its files.
- Proof: `screens/settings/settings.browser.test.ts`: a fresh device shows every figure in the hand-drawn style; choosing Ruled redraws
  the library and a new sheet prints ruled; a sheet that names its own style keeps it; the choice survives a reload and is inside the backup file.
- Depends on: E9-06, E9-11, E9-39; engine: E5-15, E5-22. Size: S.

### E9-43 Accessibility pass
- Goal: Keyboard, screen reader texts, focus, zoom.
- Read first: concept sections 5, 6.8 and 10.
- Files: `tests/browser/access/` (`table.ts` and the lists in it, `axe.ts`, `room.ts`, `keyboard.ts`, `check-states.ts`), `screens/access/` (the tests),
  `ui/use-clear-focus.tsx`; fixes in shared parts of `ui/`, `styles/` and in two screens.
- **The table:** every page of the router has its states there, also those that only a tap shows. A new state is one line. A page of the router or a tab of the editor that is
  missing does not compile.
- **Every state is looked at** by axe (WCAG 2.2 A and AA and the best practices) at 390 and 1280 px, and for room at 390, 320 and 1280 px, with text of twice the size, and at 1280 px
  and 200 percent (640 x 400): nothing goes sideways, nothing is cut off or lies over another thing, and no bar lies over what has the focus. Paper pages and rows that scroll by themselves may be wider.
- **An exception** names one rule, one element, the size and the reason, and a test fails when it is no longer needed. There are two: in Details on a laptop with text of twice the
  size a select does not show the end of "Hand, as in Warrior II", and its open list does. The YAML text in Precise scrolls sideways, because its lines are not broken.
- **Found and fixed:** the focus went behind the dock and the bars of the builder, the print preview and an asana (now the page moves on until it is seen, for every screen in `ui/shell.tsx`).
  "Only in this sheet" lay over More, and "Hand-drawn" and "Portrait" were cut off in the print choices, with large text. A tab or a choice with the focus lay over the bar of the print preview when the page moved.
  The notice about the typeface had no heading.
- **What a screen reader says:** cards of the Library, picture buttons and rows begin with the name and not with the view of the figure; the eye sees the same order as before. A step says
  "1 Mountain Pose" and no longer "1Mountain Pose". "Nothing called ..." is said once.
- **Scenario A** runs with the keyboard alone at 390 and 1280 px, and each stop of Tab has to be seen. The Hatha Beginner Flow does not fit on one page with its Sanskrit names: the preview
  says so, and the teacher switches them off.
- **Past a long list** leads one link that is in view only while it has the focus (`ui/skip.tsx`): on a laptop "Go to the steps" is the first stop after the head of the builder, before the
  asanas to add, and "Go to the Library" leads back. In the dialog that inserts from a sheet "Go to Insert" stands after "The whole sheet". The Library and the other pickers need none:
  behind their lists is nothing, or only what Close at the beginning does too.
- **My work** says "You have no sheets that Studio can read" when the only one is damaged, and no longer that there is none.
- **Not tested:** a real screen reader (VoiceOver, TalkBack, NVDA), Safari and Firefox, and a real phone with large text.
- Proof: an automated check (axe) finds no violation on any screen; scenario A runs with the keyboard only.
- Depends on: E9-08 to E9-42, E9-45. Size: M.

### E9-44 The three scenarios, then switch over
- Goal: End-to-end tests for A, B, C; remove the old app code.
- Read first: concept sections 5, 6.8 and 10.
- Files: `apps/studio/tests/scenarios/` (`teacher.ts` is what a teacher can do with the screen, `scenario.ts` runs a way on both devices), `tests/takeover/`,
  `tests/built-studio.ts`, `vite-plugin-site-texts.ts`, `vite-plugin-screen-fonts.ts`, `design-paper.ts`, `public/`, `scripts/studio-pictures.ts`. The `app/` folder of before is gone.
- **The scenarios** go through the built Studio at 390x844 with touch and at 1280x800 with a mouse, and find everything by its role and words. Files are downloaded and opened.
  Each main step leaves a picture in `out/scenarios/`, and none may be wider than the screen. They use what is there under the names of the library:
  - A: the library has no variation of Triangle with the hand on a block. The way is Change this asana, Choose, Props, Block. Child's Pose is found by the search of
    Swap, because the suggestions show the family of the old asana first.
    Hatha Beginner Flow needs two A4 pages with all its words. The preview says so, and without Sanskrit it is one.
  - B: the file that goes to a colleague has the id as its name (E9-34), so a sheet that was renamed is `new-sheet-x7k2p.sheet.yaml`.
  - C: an asana with a side is added for both sides, so three stances from the front and from above are 12 figures. A variation of an asana that a sheet of the teacher shows is offered to
    that sheet at every Done.
- **Found by them and mended:** on a phone a short sheet in the builder stood in the middle of the screen, because an empty place for messages took half of the free height.
- Mended beside them: whoever reads an asana or a sheet waits until the work of a screen that was just left is stored (`workStored`). Before, the print preview could open the older one.
- **Open:** four browser tests were red before this ticket, at 982c5b4: `view-3d` (the mouse turns it on a laptop), `step-asana` (a text that is not valid yet), `move` and `move-3d` (the dots are gone with another tab).
- **The switch.** `vite.config.ts` is the Studio, `npm run studio:build` writes `dist/studio`, and `npm run deploy` puts that folder live.
- **Visitors of before have the worker of the old app** (E9-41). It lets go by itself as long as three things stay: the worker is at `/sw.js`, its scope is `/`, and the
  manifest is `/manifest.webmanifest`. The browser of such a visitor shows the old app once more, finds the new worker meanwhile, and one of the next two
  pages it loads is the new Studio, which also removes the caches of the old worker. `tests/takeover/` visits the old app, deploys the Studio on the same `live-site.ts`, and sees it
  offline too, with `studio-app` as the only cache.
- Decided: that test builds the old app from the history, commit `1a955da`, which was live until this ticket: page and worker of that build are, byte for byte, those of the site.
  It installs the packages of that time. A build kept in the repository would be a copy of the old app. So the test needs the whole history (`fetch-depth: 0` in `ci.yml`)
  and says so when that is missing. First it built a later commit whose app never went live. The test can go when nobody has the old worker any more.
- What was stored in the old app stays in the browser, unread and untouched, and its links say "Page not found" with the way to the Library.
- **One `404.html` at the root** in place of the three in folders: with it Cloudflare Pages answers 404 for every address that holds nothing. The Studio has all its pages behind `#`, so it needs no rule that
  sends other addresses to `index.html`. https://developers.cloudflare.com/pages/configuration/serving-pages/
- Decided: no `_headers`. Pages sends `nosniff`, a `Referrer-Policy` and an `ETag` by itself, and after the first visit the worker answers. A long cache time for `assets/` would only help somebody without a
  worker, and it is not documented whether it would hold for a 404 too. A Content-Security-Policy is a ticket of its own.
- **WOFF2 for the screen**, made from the TTF of the engine while the Studio is built, so there is no second file of a font in the repository. The four faces of the first page are 528 KB and not 760 KB (compressed), so
  a first page is 871 KB and not 1,103 KB. A PDF needs the TTF, and the worker fetches those afterwards, so a device loads 2.4 MB in all and not 1.9 MB. `tests/build.test.ts` compares every letter:
  wawoff2 answers with a window into its memory, so without a copy four of five fonts were broken, and nothing else would have said so.
- Proof: the three tests pass at phone and laptop width; no import of the old app remains; `git grep -n -i "legacy" -- apps/studio/src` finds nothing.
- After this deploy, `curl -sI https://asanakit.franzai.com/sw.js` shows `application/javascript`, and `/assets/none.js` shows 404.
- After this deploy, `curl -sI https://asanakit.franzai.com/schema/pose-v3.json` (and `sheet-v3`, `collection-v3`,
  `backup-v3`) shows 200 and `content-type: application/json`, and `/schema/none.json` shows 404 (E3-16).
- Depends on: all other E9 tickets. Size: M.

### E9-46 The styles beside the figure, and an anatomy that is right
- Goal: whoever looks at an asana sees all five styles and changes them there, on a phone too; Anatomy is in colour and shows the right muscles in the right place.
- Why: the owner missed the styles. They were only in My work, Settings, and the grey of Anatomy was hardly seen.
- Files: `apps/studio/src/screens/asana/style-switch.tsx` and `src/store/choose-style.ts` (new), `screens/editor/precise-muscles.tsx`, `styles/asana.css`, `packages/engine/src/render/styles.ts`,
  `packages/engine/src/anatomy/muscles.ts`, 24 pose files.
- Decided: it is the choice of Settings, in a second place. So the Library, 3D, the files and new sheets follow it, as Settings says.
- Decided: working is red and stretched is blue, as in the first Studio. The stripes stay, so a black and white print tells the two apart.
- Found by a review of all 19 muscles and mended: the trapezius was upside down, the adductors were not seen from the front, the gluteus was a thin bar. Deltoid, chest, rotator cuff and triceps were too small.
- Found by a review of the muscles of all 154 asanas and mended: 25 entries, such as the hip flexors, which are short and not stretched in a cross-legged seat.
- Of the 86 entries the review was unsure about, 61 are settled: 62 changes in 40 poses. An entry stays when the joint angles of the figure and its load support it.
  The other 25 hang on the side.
- Settled in E9-48: a muscle can have a side. The review had found 164 entries that are true for one side only, such as the hip flexors of the back leg in Warrior II.
  Sides in the data are a new version of the format, which is the owner's decision.
- Found by an illustrator's review of all 154 asanas and mended, for every camera:
  - Solid: thin even gaps (0.006 of the height), whole limbs, no scraps. Line styles: a line behind another one stops right beside it.
  - The head hides what is behind it, and its outline stops beside a limb in front. Where the two cross decides, not the middle of the bone.
  - Every part that carries the body lies on the floor (E5-14, `render/press.ts`), and so does the head of a line figure.
    The lines of a line figure meet the floor where the pose says so, and a head in the air keeps clear of it (`render/lines-on-floor.ts`).
  - Solid has the arch of the outline between the thighs (`render/body/filled-crotch.ts`).
  - Solid and outline agree about what is in front, pair by pair, and solid keeps hands and feet that are large enough to be seen (`render/body/pile.ts`, `tips.ts`).
  - A floor at eye level is one stroke. No edge of a mat, a wall or a blanket shows in the gaps of a filled body (`render/seen-runs.ts`).
- Proof: `asana-view.browser.test.ts` (all styles in one line at 320, 390 and 1280 pixels), `muscles.test.ts`, the golden pictures: only those of Anatomy changed.
- Depends on: E9-44, E9-45, E5-15. Size: M.

### E9-47 One Edit button
- Goal: between "I see a figure" and "it is changed and saved" stands nothing that a teacher has to decide.
- Why: the owner wants one button for everything. "Make my own" was a step of its own, it stored a copy before anything was changed, the editor opened on another tab, and Done asked a question.
- Files: `apps/studio/src/screens/work/` (`edit-button.tsx`, `first-change.tsx`, `use-leaving.tsx`, `way.ts`, `arrived.ts`), `screens/asana/sheets-offer.tsx`, `screens/collection/`, `screens/editor/`.
- Decided: Edit is the one primary button of every asana, sheet and collection, whoever it is from. It stores nothing. The first change makes the copy, and until then one line says so.
- Decided: what came by a link is edited from the memory of its tab, so nothing is in My work before the first change, and the page can be loaded again.
- Decided: the editor opens on Move. The dots stay on the figure in every tab, and a dot that is taken opens Move.
- Decided: Done never asks. The page of the asana says which sheets show it as it was, and one command opens the choice. Somebody asked for it then, so all sheets are chosen at the start.
- Decided: a collection has a page to look at and an editor, like a sheet.
- Decided: Back from an editor leads to the copy when there is one, and not to the original that looks as if nothing had happened.
- Decided: whoever changes an asana wants it different. A claim of `expect` that a change of the body makes false leaves the asana in the same step (`engine/claims.ts`), and so does the contact of an arm or a leg that was moved off the floor.
- Decided: the body check speaks only of what a body cannot do, and below the panel, so neither the figure nor the tabs move.
- Decided: the way to the home screen comes after the first object and never while somebody edits.
- Decided: Back of the browser leads to the copy too. A link to the original still leads there.
- Decided: without a tab in the address My work opens on the kind of what was changed last. A chosen tab is in the address (`#/my-work/asanas`), and nothing is stored for it.
- Proof: `tests/scenarios/own-asana.browser.test.ts`: open, Edit, pull, Done are four taps, where it took five and an answer.
- Depends on: E9-44, E9-46. Size: M.

### E9-48 Muscles with a side, and every asana decided

- Why: with every muscle drawn on both sides, the anatomy of each standing asana with two different legs was half wrong.
- Format 4: a muscle is named for both sides (`quadriceps`) or for one (`quadricepsL`). Files of format 3 are refused, and nothing reads them.
- The lists of all 154 asanas were decided anew. Three reviews were compared entry by entry: the lists as they were, the review of December, and one by GPT-6.3 Astra that did not see them. Where they differed, five judges decided by the angles of the solved figure and by what it carries.
- Proof: `tests/library/muscles.test.ts` measures hamstrings, calves, quadriceps, hip flexors and gluteus on the solved figure: what is stretched is long there, on the side that is named. It also refuses a muscle that works and is stretched on one side, but for the quadriceps of two backbends.
- Not measured: the muscles of the trunk and the arms. Their entries rest on the reviews alone.
- Depends on: E9-46. Size: M.
