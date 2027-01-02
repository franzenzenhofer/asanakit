# E17 - The new Studio

Status: open. The whole Studio in the new design ("Ink circle") with its better flow. It goes live once, in one piece: look, Save and flow together.

Two orders of the owner of 2027-01-02 rule this epic:

1. **Build everything in the new design, and nothing between old and new.** One set of building blocks; the old look leaves the code in the step in which the new
   one comes. Everything can be tested and is tested. Existing libraries are used where they fit. One maintainer for the code and one for the design, apart from each
   other and from the builders, read the plan and the work and may stop it.
2. **No legacy of any kind.** The app is not really live yet. Nothing reads, keeps, converts or tests stored work, links, backups, settings or addresses of an
   earlier Studio. The format and the storage may change whenever that makes the code simpler; what is stored is then emptied without a word.

The plan passed both maintainers in the second round on 2027-01-02, with conditions. Each condition stands in the ticket before which it has to be met.
What goes live without waiting for this epic: new asanas (E14), muscles and drawing (E13). They come to `main` by themselves. The iPhone app is E15.

## What done means
1. Every screen looks and works as the design says, at 320, 390 and 1280 px and with text of twice the size.
2. Nothing of the old look is left: no token, class, block, icon, word or document.
3. Every function of today is there, or its end was decided. Logic is tested before the screen that shows it.
4. No journey takes more taps than counted on the new pages, and none more than today.
5. Both maintainers have signed the end state.

## The way: the look is changed once, for the whole app
First the Studio of today is made free of look in its screens: every colour, font, edge and raw element moves into a block, and equal pictures prove that
nothing changed. Then tokens and blocks get the new language in place, once. Then the flow of each screen is changed. So there is never a second set of tokens
or blocks. What exists for a time, on the branch only, is an old arrangement made of new blocks.

Two lists in the tests say what is left, and both only get shorter: the screens whose flow is still the old one, by `Route['page']`, and the blocks that go or
change their shape, with their users (E17-11).

## The rules, each a test with planted breaches
1. **One line of history**, the branch `studio`. Ticket branches live at most a day. The lead alone merges. `main` is merged in after each release.
2. **Look lives in tokens and in the sheet of a block.** A block has its style sheet beside it in `src/ui`, a screen its own in its folder. The sheet of a screen may
   say only: display, grid, flex, gap, margin, width and height from tokens, order, position, overflow, scroll snap. It selects only classes of its own screen, and
   places a block by a `div` of its own around it. No selector reaches into a block. Two exceptions: the figure, whose styles are the engine's, and paper (`--print-*`).
3. **A screen is made of blocks.** In `src/screens` only `div section ul ol li p span main`, no `onClick` and no `role` on an element, no class of a block.
4. **A block is closed.** No class and no style from outside. Its variants are a closed list, and all of them stand on `/kit/`.
5. **Red has four places:** the main button, the mark "Yours", the glyph Saved, the logo.
6. **Words have one place**, the folder `src/words/`, one file for each screen or subject.
7. **Names say the role**, never a year, a generation or a metaphor.
8. **One document.** From E17-12 on the documents in this repository are the only ones that count.

Commits: one block, one commit. Commits that change no picture and commits that change the view are never mixed. At most 600 changed lines outside stored pictures
and moved files, or the message says why.

## Numbers
The numbers are those of the plan. A part that is a commit of its own has a letter and is a ticket of its own (`E17-05c`), with its own proof. The number 04 is left out: it was
a test that old stored work survives. Engine work is not in this epic: E13-22 (muscles over any figure style) and E13-20 (line strength, left side, lettering) are done on `main`.

Steps 0 and 1 are written in full. A later ticket has its goal, what it depends on and the conditions that belong before it. It gets files, steps and proof
before the first ticket of its step starts. The gates are E17-16 (A), E17-27d (B) and E17-35 (the end).

## What becomes of E11 and E12
Closed means: nobody works on the old ticket any more. What it still wanted is in the new one.

| Ticket | State on 2027-01-02 | Goes on in |
|---|---|---|
| E11-01 to E11-05 | on `main` | |
| E11-06 to E11-10 | built on the Save branch, not live | E17-03 joins them; new look and flow in E17-23a to E17-26 |
| E11-11 | open, closed here | E17-27a, E17-27b, E17-27c, E17-25b |
| E11-12 | open, closed here | E17-05a, E17-05c, E17-05d; its words in E17-10a to E17-10i |
| E12-01 | done | |
| E12-02 | built on the look branch, not live | overturned by E17-12 |
| E12-03 | built, not live | overturned by E17-13 |
| E12-04 | built, not live | overturned by E17-15a |
| E12-05 | built, not live | E17-17 |
| E12-06 | built, not live | E17-25 |
| E12-07 | the address of a step is built; the rest closed here | E17-19, E17-20, E17-21, E17-22 |
| E12-08 | families and search are built; the rest closed here | E17-18 |
| E12-09 | the options are built; the rest closed here | E17-28, E13-20 |
| E12-10 | open, closed here | E17-23, E17-23a, E17-23b, E17-23c |
| E12-11 | open, closed here | E17-29, E17-30 |
| E12-12 | open, closed here | E17-27d, E17-35, E17-36 |
| E12-13 | five building blocks are built; the rest closed here | E17-07, E17-08, E17-09a to E17-09i, E17-15a to E17-15f |

"Before E12-12" in E16 means before E17-36. Of E16 these are done inside this epic: E16-08 and E16-24 (E17-06), E16-10 (E17-17), E16-20 (E17-28).
After E17-05d there are no stored older drawings: the half of E16-06 about them falls away, and E16-13 has nothing to rename there.

### E17-00 Vitest 5 and the sweep
- Goal: a commit is checked in minutes and a red run names a real fault, before this epic starts to make many small commits.
- Why: ticket branches live a day, so the gates have to be quicker than the work.
- Files: those of E16-01 to E16-04.
- Steps: E16-01, E16-02, E16-03 and E16-04, on `main`. Nothing else is done here; this ticket is the place on which the others wait.
- Proof: that of the four tickets. Then `main` is merged into `studio`, and the browser suite is green there.
- Depends on: E16-04. Size: M.

## Step 0. Ground

### E17-01 The picture tool
- Goal: one command says whether two commits show the same Studio, pixel by pixel.
- Why: step 1 changes every screen and claims that nothing can be seen of it. Without a tool that is an opinion.
- Files: `apps/studio/tests/browser/pictures/` (new), `scripts/compare-studio.ts`, `scripts/picture-differences.ts` (new),
  `apps/studio/tests/pictures/` (new), `apps/studio/tests/browser/kit-pictures.browser.test.ts` (new), `package.json`, `apps/studio/CLAUDE.md`.
- Steps:
  - One tool for states and for blocks: the Playwright page of the browser tests we have, compared with pixelmatch. Both pinned, threshold 0. No second kind of test project.
  - `npm run compare -- <commit> <commit>` builds both commits in folders of their own, walks the states of the access table and every block of `/kit/` in both at 390
    and 1280 px, and stores nothing. It prints the names of the pictures that differ and writes before, after and difference into `out/`. A state that only one commit has
    is named, and counts as a difference unless it is given by name.
  - The clock and the time zone of the page are fixed. In a first comparison by hand 6 of 474 pictures differed by the time of day alone.
  - Stored pictures only for the blocks of `/kit/` that show no figure, in `apps/studio/tests/pictures/`, written and compared on Linux alone. The Chromium of
    Playwright and the typeface of the Studio are both pinned, so no container is needed. How a system smooths letters is not: the pictures are of the
    one Fedora that runs the suite, and on Ubuntu every one with words differs.
  - A page counts as at rest when its fonts are there, no short timer and no question to a worker is open, and two pictures in a row are equal.
  - Pictures that differ, up to 20, are taken again on both sides. They are equal only when two takes are equal to the last pixel, and their names are printed: such a
    page may be drawn in two ways for people too. The first one was the bar of a phone, whose words stood on half a pixel. It is repaired here. The dialogs on a laptop were the
    same and are repaired too, with `calc-size`. A browser without it keeps the old height, so a dialog on an iPad is not repaired by this. Open, seen once and not explained: "sheet-builder, after a step was removed, laptop".
- Proof: two runs over one commit find no pixel. One planted pixel fails and is named. A planted state that only one commit has is named. The stored pictures together
  stay under a number of KB that the test holds.
- Depends on: nothing; it does not wait for E17-00. Size: M.

### E17-01b The browser suite in WebKit
- Goal: what an iPhone runs is tested in every run, not at the end.
- Why: the suite starts Chromium alone. The oldest system the Studio is built for is iOS 18; for an older one nothing is written.
- Files: `apps/studio/tests/browser/engine.ts` (new), `apps/studio/src/kit/kit.browser.test.ts` (new), `tests/scenarios/teacher.ts`, `vitest.browser.config.ts`, `apps/studio/CLAUDE.md`.
- Steps: the engine is a setting of the suite. WebKit runs `/kit/` and `tests/scenarios`, on a Mac and on Linux. A fault that only WebKit has is
  repaired here when it is small, otherwise it gets a ticket; no test is left out without a line that says why.
- Proof: both engines green. A planted use of something that WebKit lacks fails there.
- Depends on: E17-01. Size: S.

### E17-02 The open work of both branches is committed
- Goal: nothing that the join needs lies open in a folder.
- Files: `apps/studio/src/ui/`, `src/kit/`, `src/styles/`, the screens made of the new parts, `apps/studio/src/engine/settings.ts`.
- Steps: look commits its options (E12-09) and its building blocks (E12-13), Save ends E11-10. Each is a commit of its own and green.
- Proof: `git status` is empty in both folders. The browser suite of each tip is green. The pictures of look before and after its blocks are equal.
- Depends on: nothing. Size: S.

### E17-03 The two branches are one
- Goal: one branch, `studio`, holds the look and the Save of today, and shows nothing that neither of them showed.
- Why: both branches start at E12-06 and change 27 files together. Git joins some of them without a conflict and wrongly.
- Files: the files that both changed, above all `apps/studio/src/router.ts`, `src/screens/home/`, `src/screens/sheet/`, `src/screens/library/`, `src/ui/`, `src/styles/`,
  `tests/browser/access/`, and `packages/engine/api.md` for `main`.
- Steps:
  - The trial merge is made again for the tips of the day, and the list of conflicts and of places that git joins wrongly is corrected first.
  - `studio` starts at the tip of Save; look is merged in one commit whose message holds every decision and every repair. Save wins on what a page says and does, look
    on how it is built. There is one mark for whose something is, `ui/owner-mark.tsx`; `ui/mark.tsx` goes.
  - The record of the settings gets lines, left side and names, each one required, and `SHAPE` in `store/db.ts` goes up. `remix/new-sheet.ts` and `remix/general.ts` name what
    they take for the print of a sheet, `remix/settings-import.ts` compares all six. Nothing shows the three yet. This is a commit of its own, test first.
  - Then `main` as a commit of its own. Generated files are made again by their scripts, never joined by hand.
- Proof: type check, lint, unit tests and the whole browser suite. Pictures before and after: against the tip of Save only the building blocks' ground lines, the asanas seen
  from above and the headings by family may differ, each named in the message. After `main` only asanas and drawings may differ.
- Depends on: E17-02. Size: M.

### E17-05a What has no successor goes
- Goal: nothing is in the Studio that the new design has no place for and no later ticket replaces.
- Why: every file that stays is cleaned, moved and read in step 1.
- Files: `apps/studio/src/screens/builder/`, `src/screens/my-work/`, `src/screens/origin/`, `src/ui/use-long-press.tsx`, `tests/unused-classes.test.ts` (new),
  `.dependency-cruiser.cjs`, `docs/concept/studio.md`.
- Steps:
  - Tests first: no file of `apps/studio/src` that nothing imports (by the dependency cruiser), no class in a style sheet that no source names and the other way round.
    A class that is put together (`button-primary`) is known to the test by the list of the variants of its block. Both tests find a planted case.
  - The builder takes `candidate-list`, `candidates` and `members` out of `screens/collection`, because it uses them (`screens/builder/insert.tsx`). E17-05c waits for that.
  - What E11-12 still named and what is left of it goes: "Add to sheet", the plus and the long press in Asanas, "Only in this sheet", "Update them", "Swap this one in", "Keep".
  - Of `screens/my-work` and `screens/origin` goes what does not move. A part with a new home stays until the ticket that builds the home.
- Proof: both tests. A test finds none of these words in source and bundle. `npm run compare`: only the states that went are missing.
- Depends on: E17-03. Size: S.

### E17-05b Nothing for another version of the app
- Goal: the Studio knows one version of itself, and a damaged record has a way on.
- Why: the second order. About 40 places read, refuse or explain what an earlier or a later Studio wrote.
- Files: `apps/studio/src/engine/settings.ts`, `store/settings.ts`, `store/faults.ts`, `store/chosen.ts`, `remix/settings-import.ts`,
  `screens/settings/`, `share/codec.ts`, `engine/received-file.ts`, `screens/receive/words.ts`, `worker/sw.ts`, `screens/my-work/unreadable.tsx` (goes), `store/objects.ts`,
  `store/record.ts`, `screens/words.ts`, `apps/studio/CLAUDE.md`, `docs/spec/format-v4.md`.
- Steps:
  - Done already: the test that takes over the app before is gone, and with it the need for the whole history of git.
  - The record of the settings is read as it is: no refused setting, no choosing one by one until the record is whole.
  - A link or a file has two answers, it opens or "Studio cannot open this". The kinds "earlier" and "newer" go.
  - The worker keeps its two caches by name and no longer clears the caches of an app before it. It still clears the files of the last deploy.
  - `store/db.ts` goes on emptying the database when the format or `SHAPE` changes, without a word.
  - A damaged record is a fault of ours, because everything is checked before it is written. It is not left out in silence: the page that reads it, a list too, shows the
    error page with the kind and the name of the thing and one button, "Delete it". After that Home works. The console says kind and id.
- Proof: a browser test plants a damaged sheet: Home shows the error page, one tap on "Delete it", Home shows the other sheets. A damaged asana and a damaged draft the same.
  A search for the words of the old cases finds nothing. `npm run compare`: only the states of these cases differ.
- Depends on: E17-05a. Size: M.

### E17-05c Collections go
- Goal: neither the format nor the engine, the CLI, the spec or the Studio knows a collection.
- Files: 30 whole files and lines in 98 others, above all `packages/engine/src/format`, `packages/cli`, `docs/spec/format-v4.md`, `apps/studio/src/screens/collection`.
- Steps: **on `main`**, where the old Studio loses these screens in the same commit. The schema of the backup stands beside that of the collection today; it stays and its file gets its name.
- Depends on: nothing. Size: M.

### E17-05d The older drawings of the library go
- Goal: an asana has one drawing, the one of today, and a batch of asanas writes no version any more.
- Files: `packages/library/revisions/` (goes), `scripts/revisions.ts` (goes), `scripts/release.ts`, `package.json`, `packages/library`, `packages/cli`, `apps/studio/vite-plugin-library.ts`,
  `apps/studio/src/worker/sw.ts`, `apps/studio/src/screens/origin/`.
- Steps: **on `main`**, because every batch of E14 writes there. The agents of E13 and E14 are told on that day.
- Depends on: E17-05c. Size: M.

### E17-05e A sheet names an asana of the library by its id alone
- Goal: an entry that only names an asana has an `id` and nothing else, and means the asana of the library as it is today.
- Files: `packages/engine/src/format/`, `packages/engine/src/sheet/`, `packages/library/`, the four schemas, `docs/spec/`, `apps/studio/src/engine/membership.ts`.
- Steps: **on `main`**. The number of the format goes up to 5 in this commit, and every bundled file with it. `derivedFrom[].hash` goes too; `extends.hash` and the hash of a
  whole sheet or asana stay. Two tests first: a carried asana that is equal to the one of the library becomes a pin when it arrives, before anything is compared; a sheet
  that names an asana the library does not have says so with its id.
- Depends on: E17-05d. Size: M.

### E17-06 The policy and the limit of the download
- Goal: every later ticket lives under the content security policy and under the limit of the download.
- Why: a block that sets a style in code, or a painting that is too large, is found on the day it is made and not at the end.
- Files: those of E16-08 and E16-24.
- Steps: E16-08 without the header that names the address, which waits for E16-07, and E16-24. Both on `studio`.
- Proof: that of the two tickets.
- After the join: about 100 KB of the first script, packed, could come later, the screens that change something and the editing behind them. It
  changes `src/screens/screen.tsx`. The numbers are in E16-24. Not begun.
- Depends on: E17-03. Size: S.

## Step 1. No look in the screens

The proof of every ticket of this step is the same sentence: `npm run compare` finds no pixel. What a ticket proves beside that stands in it.

### E17-07 Every style sheet has an owner
- Goal: whoever changes a block or a screen finds its look beside it.
- Why: 29 sheets lie in one folder, in an order that decides who wins. `builder.css` has 495 lines, `editor.css` 335.
- Files: `apps/studio/src/styles/`, `src/ui/`, `src/screens/`, `src/kit/kit.css`, `scripts/style-sheets.ts`, `apps/studio/tests/design-rules.test.ts`.
- Steps:
  - To `src/ui`, each split to the block it belongs to: `frame`, `button`, `field`, `choice`, `container`, `figure`, `card`, `page`, `row`, `owner-mark`, `pictures`, `install`, `update`.
  - To the folder of the screen: `home`, `library`, `my-work`, `settings`, `sheet`, `asana`, `save`, `print`, `builder`, `editor` with `precise`, `share`, `receive`, `export`, `origin`.
    A class in such a sheet that other folders use belongs to a block: it goes to `src/ui`, or it gets two names.
  - `styles/studio.css` keeps one line for each folder. No sheet is longer than 200 lines. First the test that no rule depends on the order of two sheets, then the moves, one
    group for each commit.
- Proof: a test holds: a sheet lies beside its block or in its screen, and a class is defined in one sheet. Two planted breaches.
- Depends on: E17-05b, E17-05c, E17-05d, E17-05e, E17-06. Size: M.

### E17-08 The rules for screens and blocks
- Goal: a screen cannot say how something looks, and a test says so in the editor of the one who tries.
- Files: `eslint.config.js`, `tests/scripts/lint-rules.test.ts`, `apps/studio/tests/design-rules.ts`, `apps/studio/tests/design-rules.test.ts`, `apps/studio/tests/built-studio.ts`,
  `apps/studio/src/ui/link.tsx` (new), `apps/studio/src/kit/`.
- Steps:
  - Rule 3 with the parser of ESLint. Rule 2 over the sheets of the screens, and again over the built CSS. Rule 4: no block takes `className` or `style`, and a block that is not on `/kit/` fails.
  - How a screen places a block: by a `div` of its own around it. A selector that reaches into one is refused, `> *` and `:first-child` too; both are planted.
  - A list names the folders that are not clean yet. It only gets shorter.
  - The block for a link in a sentence, in place of the class `page-link`.
- Proof: for each rule a planted breach in a clean folder fails, and the same breach in a listed folder does not. A folder on the list that is clean fails.
- Depends on: E17-07. Size: S.

### E17-09a Clean: Home and Asanas
- Goal: `screens/home` and `screens/library` are made of blocks, and leave the list.
- Files: `apps/studio/src/screens/home/`, `src/screens/library/`, `src/ui/`, `src/kit/`.
- Steps: 7 files, 17 places with a class. Card, Section and PageHead are there already. What is missing becomes a variant of a block, with its place on `/kit/`, never a class.
- Depends on: E17-08. Size: S.

### E17-09b Clean: the sheet
- Goal: `screens/sheet` leaves the list.
- Files: `apps/studio/src/screens/sheet/`, `src/ui/`, `src/kit/`.
- Steps: 11 files, 24 places with a class, 6 links and one `nav` written by hand.
- Depends on: E17-09a. Size: S.

### E17-09c Clean: the builder, name, order and sections
- Goal: the list of the builder, its head and its sections are made of blocks.
- Files: `apps/studio/src/screens/builder/`, `src/ui/`, `src/kit/`.
- Steps: with E17-09d 37 files and 60 places with a class. `.sheet-head` becomes PageHead, `.builder-section` Section, `.builder-bar` CommandBar. The handle becomes a block.
- Depends on: E17-09b. Size: S.

### E17-09d Clean: the builder, a step and the chooser
- Goal: `screens/builder` leaves the list.
- Files: `apps/studio/src/screens/builder/`, `src/ui/`, `src/kit/`.
- Steps: the five buttons written by hand (`.section-button`, `.pick`, `.object-name` and two more) become Button or Row.
- Depends on: E17-09c. Size: S.

### E17-09e Clean: the editor, moving
- Goal: the figure with its dots and the 3D view are one block, Stage.
- Files: `apps/studio/src/screens/editor/`, `src/screens/asana/`, `src/ui/stage.tsx` (new), `src/kit/`.
- Steps: with E17-09f 30 files and 47 places with a class. Dots, 3D stage and the frame around the figure go into Stage, used by editor and asana.
- Proof: besides the pictures, the tests of pulling a dot by touch and by keys pass unchanged.
- Depends on: E17-09b. Size: S.

### E17-09f Clean: the editor, choosing, words and numbers
- Goal: `screens/editor` leaves the list.
- Files: `apps/studio/src/screens/editor/`, `src/ui/`, `src/kit/`.
- Steps: `.editor-head` becomes PageHead, `hold-button.tsx` stops repeating the classes of a button, `precise` uses Field and Stepper.
- Depends on: E17-09e. Size: S.

### E17-09g Clean: asana, Save, share and export
- Goal: `screens/asana`, `screens/save`, `screens/share`, `screens/export` and `screens/work` leave the list.
- Files: these five folders, `apps/studio/src/ui/`, `src/kit/`.
- Steps: 34 files, 50 places with a class. `.asana-head` becomes PageHead, `.asana-commands` CommandBar, `.asana-fact` the mark; the button of Save gives its tick as an icon.
- Depends on: E17-09e. Size: S.

### E17-09h Clean: print, settings and what was received
- Goal: `screens/print`, `screens/settings` and `screens/receive` leave the list.
- Files: these three folders, `apps/studio/src/ui/`, `src/kit/`.
- Steps: 18 files, 26 places with a class. The boxes of settings and receive become Card. Paper keeps its own measures (`--print-*`).
- Depends on: E17-08. Size: S.

### E17-09i Clean: what is left of My work and of the original
- Goal: the last folders leave the list, and the list goes with its code.
- Files: `apps/studio/src/screens/my-work/`, `src/screens/origin/`, `src/ui/`, `apps/studio/tests/design-rules.ts`.
- Steps: only the parts with a new home; the rest went in E17-05a.
- Proof: besides the pictures: no exception for a folder is left in the rules.
- Depends on: E17-09d, E17-09f, E17-09g, E17-09h. Size: S.

### E17-10a Words: the folder, Home and Asanas
- Goal: every sentence of the app is in `src/words/`, one file for each screen or subject, and this ticket begins it.
- Why: 21 files in five places hold words today, about 1,150 lines. Nobody can see that two screens call one thing by two names.
- Files: `apps/studio/src/words/` (new), `src/screens/home/`, `src/screens/library/`, `src/screens/words.ts`, `apps/studio/tests/words.test.ts` (new), `eslint.config.js`.
- Steps: a function that makes a sentence of data moves as it is, with its test. A text written in the source of a cleaned folder is an error from now on. One test over the folder finds a
  sentence that nobody uses and one that is there twice, in the source and in the bundle. No word changes here.
- Proof: a dead, a doubled and a text outside the folder, each planted.
- Depends on: E17-09a. Size: S.

### E17-10b Words: the sheet
- Goal: as E17-10a, for `screens/sheet`.
- Files: `apps/studio/src/words/`, `src/screens/sheet/`.
- Depends on: E17-09b, E17-10a. Size: S.

### E17-10c Words: the builder, its list
- Goal: as E17-10a, for what E17-09c cleaned.
- Files: `apps/studio/src/words/`, `src/screens/builder/`.
- Depends on: E17-09c, E17-10a. Size: S.

### E17-10d Words: the builder, a step and the chooser
- Goal: as E17-10a, for the rest of `screens/builder` and `engine/step-words.ts`.
- Files: `apps/studio/src/words/`, `src/screens/builder/`, `src/engine/step-words.ts`.
- Depends on: E17-09d, E17-10c. Size: S.

### E17-10e Words: the editor, moving
- Goal: as E17-10a, for what E17-09e cleaned.
- Files: `apps/studio/src/words/`, `src/screens/editor/`, `src/engine/figure-words.ts`.
- Depends on: E17-09e, E17-10a. Size: S.

### E17-10f Words: the editor, choosing, words and numbers
- Goal: as E17-10a, for the rest of `screens/editor` and `engine/issue-words.ts`.
- Files: `apps/studio/src/words/`, `src/screens/editor/`, `src/engine/issue-words.ts`.
- Depends on: E17-09f, E17-10e. Size: S.

### E17-10g Words: asana, Save, share and export
- Goal: as E17-10a, for the five folders of E17-09g, and `ui/owner-words.ts`.
- Files: `apps/studio/src/words/`, the five folders, `src/ui/owner-words.ts`.
- Depends on: E17-09g, E17-10a. Size: S.

### E17-10h Words: print, settings and what was received
- Goal: as E17-10a, for the three folders of E17-09h.
- Files: `apps/studio/src/words/`, the three folders.
- Depends on: E17-09h, E17-10a. Size: S.

### E17-10i Words: the last ones, and one place that says a name
- Goal: no text is left outside `src/words/`, and one function says how the name of an asana is written.
- Why: the setting "English, Both, Sanskrit" (E17-28) has to count on every screen. Today each screen puts the two names together by itself.
- Files: `apps/studio/src/words/`, `src/screens/`, `src/ui/`, `apps/studio/tests/words.test.ts`.
- Steps: the words of E17-09i. Then `words/names.ts`, used by every screen, with the choice "both" fixed until E17-28.
- Proof: besides the pictures: the lint rule counts for the whole of `src/screens` and `src/ui`. A screen that reads `name` or `sanskrit` of an asana by itself fails.
- Depends on: E17-09i, E17-10b, E17-10d, E17-10f, E17-10g, E17-10h. Size: S.

## Step 2. The new language, once

### E17-11 The table of the tokens and of the blocks that go
- Goal: one table with every token of today and its new name, or "goes", read by both maintainers before any value changes.
- Before it: the design rules that the new design overturns are named one by one (logo and settings on every screen, the dark ground of a toast and of a chosen chip, motion). Motion is press
  120 ms, bottom sheet and toast 200 ms, nothing else, and none when the system asks for less; the rule against motion preferences changes to allow exactly that one.
- Before it: a test lists the eleven blocks that go or change their shape, `dialog`, `toolbar`, `top-bar`, `navigation`, `select`, `disclosure`, `tabs`, `ground`, `tally`, `picture-button` and
  `side-key`, each with its users and the ticket in which the last one goes. Such a block stays under its name, with the new tokens, until then. A new user fails, and so does a listed
  block that has none left. They stand on `/kit/` under "goes".
- Depends on: E17-10i. Size: S.

### E17-12 Tokens and type
- Goal: the new values of colour, line, shadow, corner, space and type, and the documents that say them.
- Before it: E17-11 is read by both. With this commit the decisions stand in `docs/design/look.md`, `docs/design/flow.md` and `docs/concept/save.md`, and no file outside the repository counts any more. Rule 5 (red) becomes a test.
- Depends on: E17-11. Size: M.

### E17-13 Logo, app icons and the painting
- Goal: the white sitting person in the whole red dot, and the one painting of Home.
- Before it: the icon at 16 px beside the icon of a tab with a sign for a person is not taken for an account. The maskable form is looked at under the round mask. Below 20 px the form without openings.
  The painting is one file of at most 120 KB without metadata, and the worker keeps it for use without a connection.
- Depends on: E17-12. Size: S.

### E17-14 Icons
- Goal: one open set, Lucide, and a few of our own on its grid. The 19 of today go in the same commit.
- Before it: Lucide is a pinned development dependency. A script writes the data file of the used icons; a test writes it again and compares. Nothing of it at run time, and its licence is in the list of E17-28.
- Before it, drawn: Save and Saved with a plus and a tick of 9 by 9 at glyph 26, line 2, with 3 px of air; the tab Asanas as our own glyph, Warrior II on a ground line; Settings as the
  wheel; Restore as `archive-restore`, so that it cannot be taken for Share.
- Depends on: E17-12. Size: S.

### E17-15a Blocks: the frame
- Goal: three bars, the tab bar, the dock with its own ground, and two panes from 1200 px on.
- Before it: the words under dock and tab bar grow to 26 px at most, with at least 16 between two of them. WebKit runs (E17-01b). It touches no file of `src/screens`, and so does no ticket of E17-15b to E17-15f.
- Depends on: E17-01b, E17-13, E17-14. Size: M.

### E17-15b Blocks: buttons
- Goal: the main button with its word, the button beside it, the round button, the pill.
- Before it: a button ignores taps for 400 ms after it changed what it does.
- Depends on: E17-15a. Size: S.

### E17-15c Blocks: cards, tiles, rows and marks
- Goal: card, tile, row of a step, handle with arrow keys, the mark "Yours", the figure and paper.
- Depends on: E17-15b. Size: M.

### E17-15d Blocks: choosing
- Goal: chip, segmented row, tick, switch, choice rows.
- Before it: a switch that is off has the ground Well, a line of 1.5 Edge and the knob in Edge; on it is filled ink with a white knob.
- Depends on: E17-15b. Size: S.

### E17-15e Blocks: fields
- Goal: field, search, slider, stepper, file, text.
- Depends on: E17-15b. Size: S.

### E17-15f Blocks: over the page, and telling
- Goal: bottom sheet, menu, toast, notice, question.
- Before it: each of them stands on whole pixels without `calc-size`, which the oldest phone and tablet we support may not know. A test measures it in WebKit too.
- Before it: a bottom sheet is never pulled; it closes by Close, a tap beside it, Escape and Back. No block shows a part of the browser's own interface in its props, so that a library could come behind it.
- Depends on: E17-15b. Size: M.

### E17-16 Six composed pages, and gate A
- Goal: start screen first and later, asana with toast, "Save to" with nine sheets, builder with a step open, a name with the keyboard up, a sheet at twice the size, on `/kit/`, signed by both maintainers.
- Before it: the main button above the keyboard is drawn as the red pill with glyph and word, 52 high, 12 above the keyboard; once at 320 px with "Add asana".
- Gate A also asks: Save and Saved side by side without words are told apart; a switch on and off at arm's length too; dock and tab bar at 320 px and twice the size with the longest words;
  the list of E17-11 with its users; `npm run compare` shown on a commit of step 1; WebKit green on `/kit/`; no file of `src/screens` touched by E17-15a to E17-15f.
- Depends on: E17-15c, E17-15d, E17-15e, E17-15f. Size: M.

## Step 3. The flow, screen by screen

Each at 320, 390 and 1280 px, with its empty, broken and full states. A composed page of E17-16 leaves `/kit/` in the ticket of its screen. A page that the design still draws otherwise is drawn again before its ticket.

### E17-17 The start screen
- Goal: one painting, one card that is the button, and below it Not finished, Your sheets, Series. The reminder of a backup is E16-10.
- Before it: what was touched last, a sheet or a draft, is one answer with its own tests, first. The next card shows its heading and at most 24 px, no figure. On a laptop the red button stands fixed
  28 above the lower edge in the middle of the right column. The logo stays at the top, by the owner's word.
- Depends on: E17-16. Size: M.

### E17-18 Asanas
- Goal: families, level, "Yours", search with "Near to it", built on what E12-08 made.
- Before it: taps on a level are counted in the walk of gate B; the row goes if nobody taps it.
- Depends on: E17-16. Size: M.

### E17-19 Previous, next and the address of a step
- Goal: logic only: "3 of 12", the two neighbours, and series, section and step taken from the address and never from the history.
- Depends on: E17-16. Size: S.

### E17-20 The page of an asana
- Goal: one page for every asana; from a sheet with its facts, two arrows and the swipe as an extra.
- Before it: the figure is never lower than 200 px. What does not fit goes below, and the page scrolls; dock and toast stay.
- Depends on: E17-19. Size: M.

### E17-21 Its views
- Goal: Muscles, Back view, 3D and Other side as switches that change nothing that is stored, and the key of the muscles.
- Before it: E13-22 is on `main` and merged in.
- Depends on: E17-20, E13-22. Size: S.

### E17-22 More of an asana
- Goal: earlier versions with the original as the first row, "View from", Download, Delete with "It stays in 2 sheets".
- Before it: the page of the design that still names "View newer drawing" is corrected.
- Depends on: E17-20. Size: S.

### E17-23 Good places for a hand or a foot, a trial
- Goal: after a tap on a dot the figure shows where that hand or foot can go. Logic and trial, no finished screen.
- Before it: what passes is fixed. A teacher who has never seen it puts the hand on the hip in under 30 seconds without help. Who does not open "Choose" within a minute gives it the name "Ready-made". If the trial fails, pulling and the slider stay and the owner is told.
- Depends on: E17-16. Size: M.

### E17-23a The editor: Move
- Goal: tap a dot, then the place, or use the slider; the name is a field from the start.
- Before it: the name field stands above the figure on all three parts. Save is grey until the first change, on all three.
- Depends on: E17-23. Size: M.

### E17-23b The editor: Choose and Words
- Goal: variations, props, parts of another asana, the other side; Sanskrit, cue, breath, gaze, note.
- Depends on: E17-23a. Size: M.

### E17-23c The editor: by numbers, warnings, discard
- Goal: everything exact behind More, one notice for what a body cannot do, "Discard changes" with Undo, "See original".
- Depends on: E17-23b. Size: M.

### E17-24 Save to
- Goal: the list over asana, step and editor, with "Saved to General" and Undo.
- Before it: in the row "New sheet" the ring appears with the first letter, already ticked. Before that a plus stands there, and a tap on it sets the cursor into the field.
- Depends on: E17-20, E17-23c. Size: M.

### E17-25 The page of a sheet
- Goal: one page for series, own and received sheets; last, its second pane on a laptop.
- Before it: one line in the design settles the laptop: steps as tiles, four in a row in one pane, three beside an open asana, each with its facts. The mark "Yours" stays on every own sheet, by the owner's word; "View original" only where there is one.
- Depends on: E17-20. Size: M.

### E17-25b More of a sheet
- Goal: make a copy, rename, earlier versions, Download, screen stays on, Delete with Undo.
- Depends on: E17-25. Size: S.

### E17-26 Your copy of a series
- Goal: Edit and Save on a series make your copy; the next time the copies are offered, and "Another copy".
- Depends on: E17-24, E17-25. Size: S.

### E17-27a The builder: name and order
- Goal: a name field at once, "Add asana", "Start from a series", order by the handle and by "Move up" and "Move down".
- Depends on: E17-25. Size: M.

### E17-27b The builder: sections and rounds
- Goal: a card for each section, and More of it: rounds, rename, move, new section, remove.
- Depends on: E17-27a. Size: S.

### E17-27c The builder: a step
- Goal: the bottom sheet of a step: hold, side, note, seen from, Swap, Edit asana, Make a copy, move, Remove.
- Before it: hold and stepper always one under the other: the pair at full width, the stepper below, then Right, Both, Left. One form at every width.
- Depends on: E17-27b. Size: M.

### E17-27d The builder: several at once, and gate B
- Goal: select several; the chooser with ticks and "Add 2"; asanas from another sheet. Then the whole flow is walked and signed.
- Gate B: seven walks (the five of E12-12, the daily one, the wrong tap) with taps as numbers in the scenario tests, by keyboard, at twice the size and in WebKit. A fresh agent that sees only the
  pictures says what the red button does and what the dot means. The first load as a number; one printed A4 in the hand; the owner on a real iPhone. Every condition above is named with its commit,
  the list of E17-11 is shorter than at gate A, and E17-05c to E17-05e are on `main`.
- Depends on: E17-27c, E17-17, E17-18, E17-21, E17-22, E17-25b, E17-26. Size: M.

### E17-28 Settings
- Goal: one live figure for all drawing options, names, paper, new sheets, your work with back up, restore and Recently deleted, and the notices of all licences (E16-20).
- Before it: E13-20 is on `main`. First commit: a backup that differs only in one option is not "the same". The words "Left arm and leg: Grey, Black", "First side: Right, Left" and "Lines: Fine, Medium, Strong" are in the table of words.
- Depends on: E17-27d, E13-20. Size: M.

### E17-29 Print
- Goal: the paper first, then its choices, which belong to the sheet; PDF, and a picture of each page behind Download.
- Before it: the choice is called "One page, Two pages, Auto".
- Depends on: E17-27d. Size: S.

### E17-30 Share
- Goal: Share, "Copy link", Download, and what goes along.
- Depends on: E17-27d. Size: S.

### E17-31a Something from somebody
- Goal: a received sheet or asana is looked at and printed as any other; Save keeps it, closing forgets it.
- Depends on: E17-30. Size: S.

### E17-31b Restore, and two that differ
- Goal: a list of what comes; two figures and "Both, Yours, Theirs" where both have changed.
- Depends on: E17-31a. Size: M.

### E17-32 Not here, broken, a new version
- Goal: one page for what is not here, the error page of E17-05b in its final form, "New version" with Load, no storage, typeface, install.
- Before it: the page of the design that draws a damaged record as a row is drawn again.
- Depends on: E17-27d. Size: S.

### E17-33 One description
- Goal: the documents of rule 8 are true: `docs/design/`, `docs/concept/`, both README files and both `CLAUDE.md`, with pictures of the real blocks. What describes the old look goes.
- Depends on: E17-28, E17-29, E17-31b, E17-32. Size: S.

## Step 4. Live

### E17-34 Nothing old is left
- Goal: both lists are empty and go with their tests, no composed page is on `/kit/`, and a search for every name, class and word that went finds nothing.
- Depends on: E17-33. Size: S.

### E17-35 Both maintainers read everything
- Goal: the whole branch is read and every screen looked at; one round of repairs, one second look, both sign.
- Depends on: E17-34. Size: M.

### E17-36 Live
- Goal: `main`, every check green, deploy, the seven walks on the live site, and the owner has pictures. The mail says that on an iPhone the new icon comes only when the app is added again.
- Depends on: E17-35. Size: M.
