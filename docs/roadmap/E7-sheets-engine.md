# E7 - Sheets engine

Goal: a practice sheet prints correctly in every layout, carries the teacher's words, and can be taken apart
and put together by pure functions. The printout is the product.

What the audits found:
- Pagination is broken outside the 4-column default: with 1 column, or 2 columns in landscape, page 1 comes
  out blank; in 1-column landscape a cell is 371 mm high on a page with 192 mm of room. Only 4 columns are
  tested.
- `show.cues` and a step's `note` are accepted and never printed. Turning breath off also hides count and
  side.
- Every cell is fitted on its own, so figure size and line weight change from cell to cell.
- Mirrored steps keep the camera, so the working leg is drawn as the far leg; contact sheets carry no L/R
  label.
- Cell numbers collide with long titles; title size changes cell by cell; figures sit in the lower half.
- There are two layout systems: the contact sheet (`src/render/sheet.ts`) and the paper sheet
  (`src/render/sheet-layout.ts`, `src/render/sheet-page.ts`).
- PDF exists only through the browser's print dialog. A phone cannot send a PDF.
- The pen bug that covers paged sheets with black blobs is fixed in E0-05.

What the Studio needs from this epic (`docs/concept/studio.md`, section 7, R20 to R27): notes and cues,
`repeat`, `seconds`, `startSide`, a camera per step, "fit to one or two pages", PDF bytes with an embedded
font, insert and merge, swap, compare, two packings with one hash, pins.

Read `README.md` in this folder first. Paths are written as at commit eea40ef; after E2 apply the mapping
(`src/render/sheet*.ts` becomes `packages/engine/src/sheet/`).

## E7-01 Pagination that holds for every layout
- Goal: no blank page and no cell outside the page for 1 to 8 columns, A4 and Letter, portrait and
  landscape.
- Why: the live Studio offers 2 to 6 per row; 2 in landscape breaks today.
- Files: `src/render/sheet-layout.ts`, `tests/render/sheet-pages.test.ts`.
- Steps: property test over the whole matrix first; `ensureRoom` must not break on an empty page; cell
  height is clamped to the room on the page.
- Proof: the test; `npm run look` paged sheets viewed for 1, 2 and 6 columns.
- Depends on: E0-07. Size: S. Can run right after E0.

## E7-02 The teacher's words are printed
- Goal: notes, cues, labels and descriptions print, wrapped and complete; breath, count and side are separate switches.
- Why: a handout without the teacher's words is a picture list.
- Files, all in `packages/engine/src` unless a path says otherwise: `format/sheet.ts` (`show.notes`, `show.count`, `show.side`),
  `format/steps.ts`, `render/step-words.ts` (new: the words of a step), `render/sheet-bands.ts` (new: header, section title,
  footer), `render/sheet-text.ts` (new: the smallest print, and a text with its place), `render/sheet-rows.ts` (new: row heights and page
  breaks, taken out of `sheet-cells.ts`), `render/sheet-cells.ts`, `render/sheet-layout.ts`, `render/sheet-page.ts`,
  `render/sheet-figure.ts`, `render/text.ts`, `tests/render/sheet-words.test.ts` and `tests/render/printed-words.ts` (new),
  `apps/studio/app/state/sheet-doc.ts`, `apps/studio/app/sheet/sheet-options.tsx`, and the description in `primary.sheet.yaml`, which spoke of
  the file format and is now read by students.
- Steps: use the text helper of E5-03; section names, header, description and footer wrap as well; a sheet started from one of
  the library keeps its long description (`startFromSheet`).
- Decided, the switches: `sanskrit`, `numbers`, `breath`, `count`, `side` and `notes` are on without `show`, `cues` is off: cues
  belong to the pose and are long, a note was written for this very step. `count` prints "5 breaths", or `seconds` as "30 s",
  "1:30 min", "5 min". One breath is the default of every step and is not printed.
- Decided, the section: `repeat` prints as "× 3" at the right end of the title. A section without a name gets a title when it has a
  `repeat`, and two neighbours with one name are two sections.
- Decided, the sizes: no print is smaller than 2.8 mm (8 pt). Running text is 7 % of the cell width, from 2.8 to 4.23 mm (12 pt,
  `--print-body` of the design). Step names keep to the size they had with four columns and are never larger than the heading.
- Decided, the room: every figure of a sheet has the same height, and names and words add to it row by row, so a long note makes
  its own row higher and no figure smaller. Only when a row would not fit on a page do the figures give way, down to 18 mm, and after
  that the text goes below 2.8 mm. That takes a note of many hundred characters. Nothing is ever left out.
- A word that is too wide for its line breaks after a hyphen first ("Downward-" / "Facing"), and between letters only after that.
- Proof: `tests/render/sheet-words.test.ts`: a note of 120 characters and a label of 60 appear complete inside their cell on both
  papers, both ways round, with 1 to 8 columns; `show.breath: false` still prints the side.
- Left to E7-06: with 7 and 8 columns the number of a step can still run into its title. With 8, 11 long words of names, such as
  "Paścimottānāsana", break between letters at 2.8 mm, with 7 only "Shoulderstand". Left to E7-07: with this print the Primary sheet needs three A4 pages at 8 columns.
- Found in the review: a note of one very long word stalled the layout for seconds. Repaired in the wrapper, see E5-03.
- Found in the review (2026-12-26): a section without steps lost its name and its rounds. It is a line that a teacher wrote, such as "Close in silence", so it is printed, and
  the sheet view and the print preview of the Studio show it. Only one without a name and with one round prints nothing. A sheet without any step, such as
  a new one with its section "Practice", is "no steps yet" in the Studio, which offers no Print for it.
- Depends on: E5-03, E3-14. Size: M.

## E7-03 One scale on one sheet
- Goal: all figures of a sheet are drawn at the same body scale and line weight.
- Why: a lying pose with a mat is drawn much smaller than a standing one; heads differ in size between
  neighbours.
- Files: `src/render/sheet-scale.ts` (new: the scale and the floor, pure), `src/render/sheet-figure.ts` (new: the
  picture of one cell, measured and drawn from the same options), `src/render/sheet-layout.ts`,
  `src/render/sheet-page.ts`, `src/render/scene.ts` and `src/render/project.ts` (accept a given scale and floor),
  `src/cli/draw.ts`, `tests/render/sheet-scale.test.ts` (new).
- Steps: the scale is the largest at which every figure of the sheet, with its props, annotations and air, fits a
  cell. It is found once, when the sheet is laid out, from the skeletons that are drawn; so settled skeletons go into
  `layoutSheet`, and pages can be drawn one by one. All cells keep the same height for the names.
- Decided by looking: each figure is centred across its cell, and the figures of a row stand on one floor line. The
  row as a whole is in the middle of its room, so a row of lying figures does not sink to the bottom. A figure that
  would leave its cell on that line, because the camera looks down on it, moves away from it as far as it must.
- The contact sheet has the same scale and floor lines since E7-05.
- Proof: test: the thigh length in millimetres, read from the printed pages with its foreshortening taken out, is
  equal in every cell of the Primary sheet, and so is the pen.
- Depends on: E7-01. Size: M.

## E7-04 Sides are labelled and seen from the right side
- Goal: a mirrored step is seen from a mirrored camera, so the two sides of an asana are mirror pictures of each other in what
  they show, and every kind of sheet prints L or R.
- Why: left and right must never depend on colour or on guessing.
- Files, all in `packages/engine/src` unless a path says otherwise: `format/mirror.ts` (`mirrorCamera`), `format/steps.ts` (`poseOfStep`),
  `render/step-words.ts`, `render/sheet-cells.ts`, `render/sheet-layout.ts` and `render/sheet-figure.ts` (the letter in a grid), `index.ts`,
  `packages/cli/src/draw.ts`, `scripts/gallery.ts`, `apps/studio/src/engine/render.ts` and `figure-words.ts`, section 5 and `sheet.steps` in
  `docs/spec/format-v3.md`, `docs/AUTHORING.md`; tests: `tests/render/sheet-sides.test.ts` (new), `format/mirror.test.ts`,
  `format/steps.test.ts`.
- Decided, one rule: `mirrorPose` mirrors the camera with everything else, by negating azimuth and roll. So a step, the button Mirror of the Studio,
  a page in 3D and whoever calls the API see the same other side. There is no mirroring without the camera any more.
- Decided, the names: `left` and `right` swap; `front`, `back`, `top` and `bottom` stay. `side` and `three-quarter` have no name on the other side and
  become angles, and these angles become the name again. So mirroring twice still gives the same file.
- Decided, the `camera` of a step: it takes the place of the camera of the pose and is written for the side the pose shows, so it is
  mirrored too. E3-14 used it as written on both sides, and then one setting showed the front of one figure and the back
  of the other. A step with `left` or `right` is drawn exactly as in `both`.
- Decided, `--camera` on the command line and `camera` in the options of a drawing: they are no part of a document and count for every
  figure as they are.
- Decided, the letter: it comes from the `side` of the step, and the figure beside it is the one whose `shows` is that side. A step without a side
  prints none, also when its pose has `shows`; a step with a side of a pose without `shows` is an error since E3-07.
- Decided, the contact sheet: `sheet --all` and named poses are no practice, a figure there stands for the whole asana, so no letter.
  The contact sheet of a sheet (`sheet --sheet <id>`, the poster of the gallery) is one: `layoutGrid` takes the steps themselves, and the letter stands
  after the name, "Warrior I (R)". In the right corner of the cell it stood next to the number of the neighbour and read "R 17". `show.side` belongs to the paper pages; a contact sheet
  reads nothing from `print`.
- Proof: `tests/render/sheet-sides.test.ts`: every pose with a side, seen from its own camera, from `left` and from a rolled one, has every
  landmark on both sides at the mirrored place and in the same depth; with `camera: left`, the side of the front leg, that leg of
  virabhadrasana-a is nearer to the camera than the back leg on both sides; both cells carry their letter, on paper and in a grid.
- Left to E6-13: with its own `camera: side`, virabhadrasana-a shows its left side and is seen from its right, so the front leg is the far one,
  now on both sides alike. The same holds for most bundled poses with a side that are not seen from the front or from above. That is pose
  data: such a pose needs `camera: left`, or has to be written for the right side.
- Left open: the buttons and cards of `html --sheet` have the name of the pose alone, so two sides read the same there.
- Depends on: E3-07, E3-14. Size: S.

## E7-05 One layout system
- Goal: the contact sheet is a layout option of the paper sheet; `src/render/sheet.ts` is gone.
- Why: two layout systems drift; the contact sheet has no pagination.
- Files: `src/render/sheet.ts` (delete), `src/render/sheet-cells.ts` (new: rows, pages, scale and floor of every sheet),
  `src/render/sheet-layout.ts` (the measures: `layoutSheet` for paper, `layoutGrid` with a free page size),
  `src/render/sheet-page.ts`, `src/render/sheet-figure.ts`, `src/cli/draw.ts`, `scripts/gallery.ts`,
  `src/render/sheet-grid.test.ts` (new, replaces `sheet.test.ts`).
- Decided: a grid is one page of `columns` times the cell width, without margin, gutter and footer. Its words keep the
  proportion to the cell that they have on A4 with four columns.
- `scripts/look.ts` never used `renderSheet`: its review sheets show one pose from several cameras, or one pose in all
  styles, each as large as possible, and stay a tool of their own.
- Proof: `asanakit sheet --all` has the same order, columns and cells through the paper layout; the contact sheet in
  `examples/` is updated on purpose, and no printed page changes by a byte.
- Found in the review: with `--background` the paper inside an outlined figure kept the white of the style. A cell now knows the paper
  of its page (`pictureOptions`). An open head had the white of the style in single pictures too; it is paper now like the rest (`headFill`).
- Depends on: E7-03. Size: M.

## E7-06 The cell
- Goal: one title size per sheet, the number outside the title box, the figure centred, flat poses using
  the cell.
- Why: see findings.
- Files, all in `packages/engine/src/render` unless a path says otherwise: `step-names.ts` (new: number, title and Sanskrit name of
  all steps, taken out of `step-words.ts`), `text.ts` (`fitTexts`, `hasRoom`, a greatest number of lines), `sheet-text.ts`,
  `step-words.ts`, `sheet-rows.ts`, `sheet-scale.ts`, `sheet-cells.ts`, `sheet-figure.ts`, `sheet-layout.ts`, `sheet-page.ts`,
  `scripts/gallery.ts`; tests: `tests/render/sheet-cell.test.ts` (new), `text.test.ts`. Also `index.ts` (the type `WordsShown`).
- Decided, the title: one size for the sheet, the largest at which its longest title fits in two lines without a torn word. It is
  never above the size of E7-02 and never below 2.8 mm; there a title takes the lines it needs. So one very long label makes
  all titles of its sheet smaller. The Sanskrit names, in italics below, have one size as well.
- Decided, the number: it has a box in the top left corner, as wide as the widest number of the sheet. The titles stand beside it
  when all of them fit there in two lines, and lose the same width on the right, so they stay in the middle. When one does
  not fit, all numbers of the sheet get a line of their own above the titles. The bundled sheets have it beside the title with
  up to 5 columns and above it from 6 on. That line costs 3.7 mm, and titles with the whole width need fewer lines.
- Decided, flat poses: the scale of E7-03 stays one for the sheet. The mat, 1.6 statures wide with its air, limits it and not the
  height, so no figure could be drawn larger. Instead a row on paper is as high as its own figures need. A row of
  lying figures is lower, the row stands in the middle of its room, and the Primary Series needs 5 pages instead of 6 with 4 columns.
  In a row with a standing and a lying figure the lying one still has air above it: one floor line for the row (E7-03) is worth more.
- Decided, the contact sheet: its names and cues go the way of the paper pages, through `stepWords`, so it has one title size too. It had its
  words inside each picture before. Its cells keep the height that was asked for. The poster of the gallery got cells of
  320 instead of 300 pixels, so that titles of two lines leave its figures the size they had.
- The column count is a plain input, `print.columns`: nothing in the layout asks for a certain one (for E7-07).
- Proof: `tests/render/sheet-cell.test.ts`: in the four bundled sheets at 2 to 8 columns, on paper and as a contact sheet, no two texts
  of a page overlap, all titles have one size, no name touches a number, and on paper every figure is in the middle of its cell, in
  a row without empty height; sheets viewed.
- Left open: with 8 columns a few Sanskrit words, such as "Paścimottānāsana", still break between letters at 2.8 mm.
- Depends on: E7-02, E7-03. Size: M.

## E7-07 Fit to one or two pages
- Goal: a sheet with `print.columns: { pages: n }` chooses how many figures stand in a row, so that it fills at most n pages.
- Why: nobody wants to guess column counts.
- Files, all in `packages/engine/src` unless a path says otherwise: `render/sheet-fit.ts` (new, the choice), `render/sheet-layout.ts`,
  `render/sheet-cells.ts`, `render/sheet-figure.ts`, `render/sheet-scale.ts`, `render/sheet-rows.ts`, `render/text.ts` (hyphens), `render/step-names.ts`,
  `render/step-words.ts`, `render/sheet-text.ts`, `format/sheet.ts`, `format/problem.ts`, `format/problem-message.ts`; `packages/cli/src`: `draw.ts`,
  `option-values.ts`, `output-plan.ts`, `commands/render.ts`; `docs/spec/format-v3.md`, `docs/AUTHORING.md`, `README.md`; tests:
  `render/sheet-fit.test.ts` and `tests/render/sheet-fit.test.ts` (new), `render/text.test.ts`, `tests/render/sheet-cell.test.ts`.
- Decided: it is in the document, and in the field that was there. `columns` is a number or `{ pages: n }`, so the two cannot contradict
  each other. The wish is kept and not the number that was found: with one step more, or on Letter, that number is another one.
  `layoutSheet` has no option for it. `asanakit sheet --spec --pages n` puts it in place of `columns` for one print, as `--paper` does for the paper.
- Decided, the order of the choice: no torn word, then the largest figures, then the fewest in a row.
- Decided: the figures may get smaller than their cells allow, in steps of 1 %, until the highest one of the sheet is 18 mm high with its
  air. With the column count alone the Primary sheet of 60 steps had two pages on A4 only at 8 in a row, and never on Letter. Words never get smaller for it.
- Decided: a sheet that cannot fit gets the fewest pages it can have, and `SheetLayout.problems` has `too-many-pages` with the pages wanted and
  needed. The CLI prints it. `SheetLayout.columns` is the number that was found, for the Studio to show.
- Decided, torn words: a word that is too wide breaks after its own hyphen, then before "āsana" or "asana", then between letters with
  at least three letters on the next line. Every break between two letters gets a hyphen; numbers and addresses get none.
- On paper a line may take the whole width of its cell, because 4 mm lie between two cells. A contact sheet, whose cells touch, keeps
  its 92 %. Rows of small cells stand closer together: a tenth of the width of a cell, at most 4 mm.
- Proof: tests: the Primary sheet, which has 89 steps since E6-15, has three pages in A4 and in Letter when it is asked for three; asked for one it has
  three, with the message (with its 60 steps before it was two); in the
  four bundled sheets, both papers and both ways round, no count that fits has larger figures; the overlap test of E7-06 in Letter and
  landscape too. Sheets for one and two pages viewed.
- Depends on: E7-06. Size: S.

## E7-08 Take sheets apart and put them together
- Goal: `insertSections(target, source, choice, { at, atHand })`, `swapPose(sheet, steps, pose, atHand)`,
  `diffSheets(a, b, atHand)`. All three are asynchronous, because hashes are.
- Why: remix. "Merge" is inserting all sections of another sheet; a teacher takes the hips section of a
  colleague's sheet into their own.
- Files: `packages/engine/src/sheet/`: `insert.ts`, `swap.ts`, `diff.ts` (new, each with its test), `known-entry.ts` (new, what an
  entry of `poses` means), `place-entry.ts` (new, brings an entry into a list), `pairs.ts` (new, which step is which);
  `resolve-sheet.ts` and `ops.ts` give parts of theirs to them; `packages/engine/src/index.ts`; `docs/spec/format-v3.md`, section 10.
- Steps: `insertSections` brings the needed poses along, renames an embedded pose id that collides with a
  different pose of the target, and writes `derivedFrom` on each inserted section; `swapPose` keeps side,
  count and note, drops a custom label and removes poses no longer used; `diffSheets` lists added, removed,
  moved and changed steps and sections. All pure, inputs unchanged.
- Decided: **a different pose under the same id** is one with another content hash. A whole pose is hashed, a pin says its hash,
  and a variation has the hash of its whole pose. So a pin, a variation and a whole pose can be the same pose; then the entry
  of the target stays as it is written. The base of a variation is looked for in its own sheet, then in `atHand`, by id and hash.
- `atHand` is a list of whole poses that a sheet names and does not carry. It is a list and not a library by id, because two
  sheets can need two versions of one base. What is needed and missing is a `FormatError` that names it; nothing is guessed.
- Decided: **a step whose pose the source only pins** brings the pin along, and nobody has to have the pose. Only when its id
  means another pose in the target is the pose itself needed, from `atHand`: a pin cannot get another id, so the pose comes in
  whole. A pin without a hash, and a step whose pose is not in the list at all, are errors.
- Decided: a pose that gets another id is a copy by section 10 of the spec, made with `fork` or `forkVariation`, so it says what it
  was made from. A base that only the source carries comes along; with another id, its variations follow it.
- Decided: an inserted section names the source first, then the entries it had itself, or else those of the source, so the
  first author keeps the credit. Chosen steps come in as a section with the name and `repeat` of theirs. `startSide` is the
  target's, so a step with `side: both` starts as the target does.
- Decided: `swapPose` also drops `side` when the new pose has no `shows`, because such a step cannot be drawn. The camera of the
  step stays. The base that a removed variation alone needed goes with it. Entries that no step named before stay.
- Decided: `diffSheets` also lists the fields of the sheet itself, so its list is empty exactly when both hashes are equal. A swapped
  pose, and one with another content under the same id, are a change of the field `pose`; `diffPoses` tells the rest. The
  steps of an added or a removed section are not listed one by one, only those that moved into it or out of it.
- Proof: tests: merging two sheets that embed different variations under one id draws both correctly;
  diff of a sheet with itself is empty; swap leaves the hash of every other step unchanged.
- Depends on: E2-13, E3-13, E3-14. Size: M.

## E7-09 Pins and packing
- Goal: `packSheet(sheet, 'pins' | 'full', library, own)`, `setPins(sheet, changes)`, `outdatedPins(sheet, library)` and
  `missingVersions(sheet, library)`.
- Why: a link carries pins, a file carries everything; a sheet shows "3 asanas have a newer drawing" and changes only after a yes.
- Files: `packages/engine/src/sheet/pack.ts` and `pins.ts` (new, each with its test), `resolve-sheet.ts` (`versions`, `findEntries`; `pinPoses` is
  gone), `packages/library/src/node.ts` (`findRevision`), `packages/cli/src/old-drawings.ts` (new, with its test) and the loading of a sheet file in
  `draw.ts`, `tests/library/sheet-packing.test.ts` and `tests/cli/older-drawings.test.ts` (new), `tests/property/sheet.test.ts`; the callers of `pinPoses` in
  `apps/studio/app/lib/share.ts`, `app/sheet/sheet-builder-page.tsx` and `src/engine/library.ts`; sections 10 and 11 of `docs/spec/format-v3.md`.
- Measured on 2026-12-26 with the bundled Primary sheet (50 steps, 37 asanas). The length is the one of the whole link: raw deflate and base64url
  behind `https://asanakit.franzai.com/#/i/1.`; 1 KB is 1,000 bytes. The concept had 3,131 and 12,218 characters, with data of format 2.

  | Sheet | Link with pins | Link with everything | File with pins | File with everything |
  |---|---|---|---|---|
  | Primary, 37 asanas | 3,250 characters | 16,114 characters | 7.4 KB | 75.4 KB |
  | the 60 longest bundled asanas, a note on every step | 4,474 | 27,726 | 11.6 KB | 128.9 KB |
  | 60 variations of a teacher, a note on every step | 9,739 | 34,749 | 27.5 KB | 138.3 KB |
  | all 108 bundled asanas, a note on every step | 7,765 | 45,093 | 20.6 KB | 212.8 KB |

- So 60 own variations are over the budget of 8,000 characters for a link, and E9-32 offers the file.
- Corrected: the format has no limit of nodes or bytes, and E3-20 names none. The tests hold every file of the table below the 250 KB that the
  concept allows for a stored short link.
- Decided: **`library` is what every reader can find by a hash**: the poses as they are now and, in the new field `versions`, others of them that the caller
  brought. Only such a pose becomes a pin. `own` are poses that only the caller has, such as the base of a variation of an own asana. In
  one list with the others, an own asana would become a pin that nobody else can open.
- Decided: **with `pins` a variation stays one** while the reader finds its base, in the library or as a pose that a step of the sheet shows.
  Otherwise it is written out whole. A pin with a hash is passed on as it is; nobody has to have its pose for that.
- Decided: a variation that is written out names its base at the end of `derivedFrom`, because `extends` no longer says it.
- Decided: **an entry that no step names is in neither packing.** It has no meaning by section 11 of the spec, and one that nobody can find would
  otherwise keep a sheet from being sent.
- Decided: `packSheet` does not ask whether the sheet can be drawn. A step with a side of a pose without `shows` is told to whoever opens it, as
  to its author. What nobody has under its hash is an error that lists every such pose, never the present drawing.
- Decided: `versions` also counts in `resolveSheet`, so there is one way to look up a pose. They are found by the hash alone and never by the id.
  `missingVersions` lists what to bring: `findRevision(hash)` or `getRevision(hash)` in Node, `revisionPath(hash)` in the page. A pose that the
  library no longer has is in this list, and not in `outdatedPins`, because there is nothing newer.
- Decided: `outdatedPins` compares pins and the bases of variations, and gives the new pose with each, which is what `setPins` takes. What a sheet carries
  whole counts as its own: nobody can tell an old library drawing from a teacher's pose under the same id. Packing with `pins` and the old
  version in `versions` makes it a pin again.
- Decided: `setPins` keeps what an entry is: a pin gets the hash, a variation the hash of its new base, a carried pose is replaced. The last is for
  "Update all" (E9-29), where the new version of an own asana may be a variation itself. A change names its entry, so the review (E9-36) can pass on one
  alone. A change that fits no entry is an error.
- Found in the review (2026-12-26): `setPins` took poses and looked for entries with their ids, so the yes to a new base also replaced an own pose of the sheet with that id. It takes
  what `outdatedPins` gives now, entry by entry.
- Found in the review: with `pins`, a base became a pin that cannot be a base in the library, and the link could not be opened. The pins are decided first, then which variations still
  have their base.
- Found in the review: both packings dropped `x-` keys. A pin has room for those at the top of a pose; a pose with one further in stays whole, unless the library has the same.
- Decided, the CLI: `asanakit sheet --spec` draws a sheet with the drawings it was made with and lists on stderr which asanas have a newer one, with the
  hash to write for it. Before, that was the error `pose-changed`. It stays one for a hash that was never published.
- Left to E9: the Studio still draws a pin only when the library has it now (`drawableSheet`); fetching old versions is E9-36. The link of the old app
  still carries everything while that fits.
- Proof: the tests above: both packings of the four bundled sheets have one hash and print the same pages; so have sheets with own poses, with
  variations whose base was redrawn, with one pose in several steps and with the pin of an older drawing; `outdatedPins` lists exactly the
  poses whose library hash differs; the CLI writes the same bytes with a library in which the asana was redrawn.
- Depends on: E3-11, E3-14, E6-18. Size: M.

## E7-10 PDF as bytes, in the browser and in the CLI
- Goal: `sheetToPdf(sheet)` returns a vector PDF with the bundled font embedded, and what the sheet asks for and cannot have.
- Why: a phone can share a PDF file, not a print dialog; the CLI refuses `-o a.pdf`.
- Files: `packages/pdf/` (new package `@franzenzenhofer/asanakit-pdf`, depends on the engine),
  `packages/pdf/src/index.ts`, `packages/pdf/src/pdf.test.ts`, `packages/cli/src/{output-plan,draw,write,fonts}.ts`,
  `tests/pdf/`.
- Steps: do not write a PDF writer. Evaluate maintained libraries that turn SVG paths and text into PDF and
  run in a browser and in Node (candidates to check: `pdfkit` with `svg-to-pdfkit`, `jspdf` with
  `svg2pdf.js`, `pdf-lib`); choose by maintenance, licence, font subsetting with the IAST letters, bundle
  size in KB, and identical output in both environments; write "checked X, Y: no because ..." into the
  package README. The engine stays free of the dependency.
- Proof: test: text search in the PDF bytes' extracted text finds `Vīrabhadrāsana`; page size is A4 or
  Letter exactly; the same sheet gives the same bytes in Node and in a browser test; the file opens in the
  system PDF viewer (looked at once).
- Decided:
  - pdfkit 0.21.0, pinned. The README of the package has the libraries that were checked, with sizes and dates.
  - The way from SVG to pdfkit is our own and strict: `svg-to-pdfkit` and its fork pass over what they do not know without a
    word and give the weights 600 and 700 one face. An unknown element, attribute, colour or letter is an error.
  - The caller passes in `readFont`, which gives the bytes of a font file. There is no default: a browser and Node have the files
    in different places, and a guess that fails would only show on somebody's phone.
  - fflate compresses in Node too, because the zlib of Node gives other bytes than a browser has.
  - No date in the file, and its id comes from the title, so two sheets with one title have one id. No XMP: pdfkit needs a date for it.
  - The language of the document is `en`, because the format has no field for one.
  - Greys are written as grey, for the black ink of a printer. Colours are `#rrggbb` or `#rgb` only, so `--background white` is an error.
  - `render` and the contact sheet write `.pdf` as well, because they are pictures of the engine too. `strip` does not: nobody prints it.
  - The browser test is `tests/pdf/bytes.browser.test.ts` with a config of its own at the root; `npm run test:browser` runs it after
    those of the Studio.
- Found in the review (2026-12-26): `sheetToPdf` gave only bytes, so nobody learned that a sheet needs more pages than it asks for. It gives `{ pdf, problems }`.
- Depends on: E7-06, E4-13. Size: M.

## E7-11 The CLI prints what it is told
- Goal: no option of a drawing command is passed over in silence: it has its effect, or it is an error that says what it is
  for. Several pages never overwrite each other.
- Why: E4-10 and E7-10 had already done most of it: options without effect are errors, `--settle` works for a sheet file, `.pdf` is a
  PDF, and a name without an extension is an error. Still open were: a sheet file could not be printed in another style or with other
  columns; of an option given twice the last one won; `--background nonsense` drew a picture; `--columns 1.5` was taken; `--lib` beside a
  sheet file that carries its poses did nothing; a folder with the name of page 2 stopped the print after page 1; and page 3 of
  an older print lay unnoticed beside a new one of two pages.
- Files, in `packages/cli/src`: `output-plan.ts`, `print-options.ts` (new), `other-pages.ts` (new), `given-options.ts`, `option-values.ts`,
  `drawing-options.ts`, `raster.ts`, `resolve.ts`, `write.ts`, `draw.ts`, `bin.ts`, `commands/render.ts`; `tests/cli/sheet.test.ts` (new);
  `README.md`, `docs/AUTHORING.md`.
- Decided, a sheet file: an option counts when the file has a word for the same thing in `print`: `--paper`, `--style`, `--columns` (and
  `--pages` of E7-07). These change how the same sheet looks, which a teacher wants to try, or needs for one printer. `--settle` stays, because
  the format has no word for it. The rest is an error: `--camera`, because each step has its own; sizes, because the paper decides
  them; `--sheet-title`, `--numbered` and `--caption`, because they are the words of the sheet and belong into the file.
- Decided, twice: an option given twice is an error, and so are `--muscles` and `--no-muscles` together. The usual "the last one wins" hides
  that `--sheet a --sheet b` draws only b.
- Decided, pages: `week.svg` becomes `week-1.svg`, `week-2.svg`; a single page keeps the name. The same print run again writes over its own
  pages, as `-o` does everywhere. A page of an earlier print is named on stderr and stays: the program cannot know whose file it is, and
  an error would stop a print that is right. All names are checked before the first page is written.
- Proof: tests on the real CLI in a temp folder: an option that does not apply is an error; a 3-page sheet
  writes 3 files or one PDF; `output-plan.test.ts` holds the table of every option and output.
- Found in the review: a link from one page name to another let page 2 write over page 1. All names are followed to their file before the
  first page is written, also links to a file that is not there yet and two names of one file. And `--background 'url(#x)'` passed as a
  colour; a paint that is no colour is refused.
- Depends on: E4-10, E7-10. Size: S.
