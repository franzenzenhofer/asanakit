# The flow of today's Studio, walked as five users

Walked on 2027-01-01 against the live https://asanakit.lalo.li with Chromium on the test machine. Phone is 390x844 with touch, laptop is 1280x800. Every user started
with an empty device. The live page loads `index-BZXnz2tk.js`, the same file name as the build in the `review` worktree (HEAD `06ac0522`).

**How it was counted.** A tap is one finger down, a pull on a dot included. A select counts as two (open, choose). Typing is not counted, and neither is the
tap into a text field, which is given as "+ n fields". Scrolling is not counted but noted. The script knew the way, so these are the shortest counts a
person gets, not an observation of real people. "Unclear" is my judgement from the screen; "stored" was read from IndexedDB after the step.

Pictures: `flow-today/`. `u1` to `u5` are the users, `u6` is a set of extra storage checks. Source paths below start at `apps/studio/src/`.

| User | Goal reached after | Different screens and dialogs | Whole walk |
|---|---|---|---|
| 1 phone | 2 taps | 2 | 4 taps, with a look at one asana and back |
| 1 laptop | 2 taps | 2 | 3 taps, with a look at one asana |
| 2 phone | 9 taps + 2 fields, and the search field | 6 | 10 taps |
| 3 phone | 7 taps + 1 field | 4 | 10 taps, with a look for it afterwards |
| 4 phone | 12 taps (7 if the user already knows the sheet) | 6 | 16 taps, with the wrong way too |
| 5 phone and laptop | 10 taps, 3 of them without effect on the print | 5 | 12 taps, with a second print |

## User 1: first-time visitor, a beginners' sheet

| Tap | Screen | What is unclear |
|---|---|---|
| 0 | Library, tab Asanas (`u1-phone-01`) | No word on what this is or where to begin. 154 asanas, 28.5 phone screens long, each with a plus. The phone shows five blue strokes and no name. The ready sheets are behind a second tab |
| 1 | Library, tab Sheets (`u1-phone-02`) | Four sheets with thumbnails, a name and a step count. Nothing says which is for beginners except the word in one name, nor how long any takes |
| 2 | Hatha Beginner Flow (`u1-phone-03`) | The one blue button is **Edit**, for somebody who came to practise. Share falls to a second row. No Back arrow on a phone, though the asana page has one. First figure begins at about half the screen |
| - | The same, scrolled (`u1-phone-04`) | Works well: large figure, name, breaths, cues. 11 screens long, without a place to see how far one is |
| 3 | Cow, from its figure (`u1-phone-05`) | Nothing shows that a figure can be tapped. Here: 2D/3D, five styles, six views (13 choices) between the figure and the cues |
| 4 | Back in the sheet (`u1-phone-06`) | Good: the same place as before |

Laptop (`u1-laptop-01` to `05`): the same two taps, but the sheet opens as printed A4 pages with zoom and arrow buttons, not as a list to practise from. At
1280x800 one figure and two names are in view. Figures are links here too, with nothing that shows it.
Nothing was stored in either walk.

## User 2: teacher, an arm in Warrior II, a name, a new sheet

| Tap | Screen | What is unclear |
|---|---|---|
| 0 | Library, "warrior 2" typed (`u2-phone-01`) | Good: finds Warrior II at once |
| 1 | Warrior II (`u2-phone-02`) | Edit and Add to sheet stay in view. Which comes first for "changed, in a sheet" is not said |
| 2 | Editor (`u2-phone-04`) | The title already says "Warrior II, variation", before anything was changed. The grey line "Your first change makes your own copy" is the only warning. Nothing stored yet |
| 3 | The left hand is pulled up (`u2-phone-05`) | **Stored 0.7 s later as a new asana in My work.** The warning line turns into "From Warrior II" and no message says that something was saved |
| 4 | Tab Details (`u2-phone-06`) | The name is under "Details", third of Move, Choose, Details, Precise. The title itself cannot be tapped |
| 4 + field | Renamed (`u2-phone-07`) | Saved with each pause in typing. Still no sign of it |
| 5 | Done, page of the own asana (`u2-phone-08`) | "Done" does not say where it went. Only the bar at the bottom moved from Library to My work. No word "mine" on the page |
| 6 | Dialog Add to sheet (`u2-phone-09`) | Empty but for one sentence. Good: says it can be the first step of a new sheet |
| 7 | New sheet (`u2-phone-10`) | The sheet is made at once, **without asking its name**: "Warrior II, arms up is in 'New sheet'." |
| 8 | Open, the builder (`u2-phone-11`) | Opens for editing. No bottom bar any more. The section is called "Practice", which nobody chose |
| 9 + field | Rename, "Tuesday class" (`u2-phone-12`) | "Rename" is a small link. The field does not take the focus by itself (`builder-head.tsx` does not pass `startsHere`) |
| 10 | Back (`u2-phone-13`) | The builder has no Done and no "saved". Back leads to the asana, not to the new sheet. The asana page does not say that it is in "Tuesday class" |

Without the optional name for the sheet, goal after 7 taps, and every sheet made this way is called "New sheet".

## User 3: Ashtanga practitioner, own primary series with one easier asana

Chosen swap: Marichi's Pose C for D.

| Tap | Screen | What is unclear |
|---|---|---|
| 1, 2 | Sheets, Ashtanga Primary Series (`u3-phone-01`) | 57.7 screens long. No way to jump to a section. No "make this mine": one has to guess **Edit** |
| 3 | Builder (`u3-phone-02`) | "Your first change makes your own copy. The original stays." Undo, Redo, Preview, Share, Rename, Select and two buttons at the end. 15.5 screens long, no search |
| 4 | Step 80 + 81, Marichi's Pose D (`u3-phone-03`) | About 7,600 px of scrolling, nine screens, to get there |
| 5 | Dialog Swap (`u3-phone-04`) | "Same family": nine twists with names only. **No level**, so nothing says which is easier. Pose C is fifth, cut off by the lower edge |
| 6 | Swapped (`u3-phone-05`) | **The whole series is copied now.** The message says only "Marichi's Pose C is in the place of Marichi's Pose D. Undo". Pose C now stands twice in a row, and nothing says so |
| - | Top of the builder (`u3-phone-06`) | The copy is called "Ashtanga Primary Series", exactly like the original. The warning became the link "From Ashtanga Primary Series" |
| 7 + field | Rename (`u3-phone-07`) | Nothing suggested it. Without it two things have one name |
| 8 | Back, the own series (`u3-phone-08`) | Good: leads to the copy. But no mark shows which asana differs. "From ..." is the only sign of whose it is |
| 9 | My work (`u3-phone-09`) | Found. The cover is the first figure, the same as for the original |
| 10 | Library, Sheets (`u3-phone-10`) | The original stands there without a hint that an own version exists. Edit there makes a second copy |

## User 4: returning user, a variation of last week, out of one sheet

Set up before the walk: two own asanas, and "Warrior II, variation" in the sheets "Monday class" and "Wednesday class". All dates were set back by eight days in the store.

| Tap | Screen | What is unclear |
|---|---|---|
| 0 | Library (`u4-phone-01`) | The same first screen as on the first day. No "continue", and own asanas appear in this list only when one searches |
| 1 | My work (`u4-phone-02`) | Opens on the kind that was changed last, here Asanas. "Changed on 24 December 2026" helps. With default names, every variation is called "..., variation" |
| 2 | Tab Asanas (`u4-phone-03`) | Was open already, one tap for nothing |
| 3 | The variation (`u4-phone-04`, `05`) | **Does not say in which sheets it is.** No way to take it out of one |
| 4 | Its editor (`u4-phone-06`) | "Used in 2 sheets." Without their names and without a link. Somebody finds that only by opening Edit |
| 5, 6, 7 | Back, Back, tab Sheets (`u4-phone-07`) | The user has to guess which sheets, and open them one by one |
| 8 | Monday class (`u4-phone-08`) | Nothing can be taken out here |
| 9, 10 | Edit, the step (`u4-phone-10`) | Side, hold, Swap, Change this asana. No Remove |
| 11, 12 | More, Remove (`u4-phone-11`, `12`) | Remove is the last of five commands, below breath, view and note. Good: message with Undo |
| 13 | Back (`u4-phone-13`) | The empty sheet stays |

**The wrong way** (taps 14 to 16, `u4-phone-14`, `15`): in My work, Select, tick, Delete looks like the direct answer. It moves the asana to Recently deleted, and
both remaining facts go unsaid: the sheets still show it, and it was not taken out of any. Read from the store: "Wednesday class" still has the drawing.
After Remove the text of "Monday class" also still carries the drawing in its `poses` list, though no step shows it (`removeStep` in the engine touches the steps only).

## User 5: teacher, another figure style, then print

| Tap | Screen | What is unclear |
|---|---|---|
| 1 | My work (`u5-phone-01`) | Settings is found only here, as a small link. Nothing in the Library leads to it |
| 2 | Settings (`u5-phone-02`) | Good: each style with a figure. "For this device and new sheets." says, in six words, that existing sheets do not follow |
| 3 | Outline chosen (`u5-phone-03`) | Stored at once |
| 4, 5 | Library, Sheets (`u5-phone-04`, `05`) | The asanas are in Outline now. **The sheets are still Hand-drawn** |
| 6 | Hatha Beginner Flow (`u5-phone-06`) | Still Hand-drawn. It looks as if the setting had not worked. No word why |
| 7 | Print preview (`u5-phone-07`) | Style says Hand-drawn. On a phone the page is cut off at the right, two rows of zoom and arrows, and Style is at the lower edge |
| 8, 9 | Style, Outline (`u5-phone-09`) | On a phone hardly a trace of the change is in view. The note "your choices count for this print only" is far below (`print-preview.tsx`) |
| 10 | Print | `window.print` was called once. No browser here has a print dialog, so the paper itself was not seen |
| 11, 12 | Back, Print again (`u5-phone-11`) | **Hand-drawn again.** For a Library sheet the choice has to be made for every print |

Laptop (`u5-laptop-01` to `11`): same taps, same result. All choices stand beside the page there, which is much clearer.

## Extra checks of what is stored (`u6`)

| Done | Stored |
|---|---|
| Warrior II edited from the Library twice, left by Back both times | Two asanas, both "Warrior II, variation" (`u6-phone-01`). Back keeps the change as Done does |
| "Solid" tapped on the page of one asana (`u6-phone-03`) | The setting of the **whole device** is Solid now. Nothing says so |
| The own sheet made before that (`u6-phone-04`) | Still Hand-drawn, and it prints so |
| Style chosen in the print preview of an own sheet (`u6-phone-05`) | The sheet itself is changed for good. Said nowhere. For a Library sheet the same tap is forgotten |
| "Change this asana" inside an own sheet (`u6-phone-07`, `08`) | The variation lives in this sheet alone and keeps the name "Warrior II". My work, Asanas does not have it (`u6-phone-09`). To keep it: link "Only in this sheet", then "Save to my asanas" |

## The problems, worst first

| # | Problem | Users | Source |
|---|---|---|---|
| 1 | The first change stores a copy and nobody is told when or where. Back and Done both keep it. There is no Save and no way to just try something, except Undo | 2, 3 | `store/session.ts` (`REST`, `#writeOnce`, `openSession`), `screens/work/first-change.tsx`, `screens/work/use-leaving.tsx` |
| 2 | An asana does not say in which sheets it is, and cannot be taken out from there. The editor gives a number without names | 4 | `screens/asana/asana-view.tsx`, `screens/editor/used-in.tsx`, `screens/editor/words.ts` |
| 3 | A copied series has the very name of the original, and no sign at the moment of copying. Each Edit from the Library makes one more copy, also of asanas | 2, 3 | `remix/copy.ts` (`ownCopy`), `store/session.ts` (`openSession`) |
| 4 | Three rules for style: Settings changes asanas but no existing sheet; a tap on an asana page changes the device; a choice in print is kept for an own sheet and forgotten for a Library sheet | 5 | `screens/asana/style-switch.tsx`, `store/choose-style.ts`, `screens/settings/settings.tsx`, `screens/print/use-print-choices.tsx` |
| 5 | No beginning. The first screen is 154 asanas, for the first visit and for the hundredth; ready sheets behind a tab, own work in the other place | 1, 4 | `router.ts` (`parseRoute`), `screens/library/library.tsx` |
| 6 | One wish, two results: an asana changed from its page goes to My work, changed from a step it is only in that sheet and keeps the old name | 2, 3 | `remix/scope.ts`, `store/sheet-asana.ts`, `screens/builder/only-here-dialog.tsx` |
| 7 | Delete in My work looks like "take it out", leaves the sheets as they are and does not say so | 4 | `screens/my-work/use-changes.tsx` (`goneWords`), `screens/my-work/work-list.tsx` |
| 8 | Remove from a sheet takes Edit, step, More, Remove. It is the last command behind a fold | 4 | `screens/builder/step-details.tsx`, `steps-commands.tsx` |
| 9 | "New sheet" is made without asking its name, so the sheets are called "New sheet" | 2 | `screens/add-to-sheet/use-add-to-sheet.tsx`, `remix/new-sheet.ts` |
| 10 | Swap offers no level and no order by it, so "easier" cannot be found. It does not say when the asana is already the step before | 3 | `engine/swap-list.ts`, `screens/builder/asana-picker.tsx`, `swap.tsx` |
| 11 | Edit is the one blue button on a sheet, for people who came to practise or print | 1, 5 | `screens/sheet/sheet-head.tsx`, `screens/work/edit-button.tsx` |
| 12 | 102 steps without a jump to a section, in the sheet (57.7 screens) and in the builder (15.5) | 3 | `screens/sheet/reading-list.tsx`, `screens/builder/section-list.tsx` |
| 13 | Whose it is shows only as "From ..." and as the marked place in the bar. "Mine" appears in lists, never on the page | 2, 3 | `screens/asana/asana-head.tsx` (`Facts`), `screens/sheet/sheet-head.tsx` (`Facts`) |
| 14 | On a laptop a sheet opens as print pages, so a beginner sees one figure and zoom buttons | 1 | `screens/sheet/sheet-view.tsx` (`Steps`), `ui/paper-desk.tsx` |
| 15 | Settings is only on My work, logo without a name on a phone and only in the Library | 5 | `screens/my-work/my-work.tsx`, `screens/library/library.tsx` |
| 16 | 13 drawing choices on every asana page, above the cues | 1, 2 | `screens/asana/asana-parts.tsx` (`Stage`) |
| 17 | The name of an asana is under Details | 2 | `screens/editor/details.tsx`, `panels.ts` |
| 18 | No Back arrow on a sheet on a phone; the asana page and the builder have one | 1 | `screens/sheet/sheet-head.tsx` (`ObjectHead`) |
| 19 | One thing, several words: "steps" in the Library and "asanas" in the builder for the same 102; Edit and Change this asana; Done, Back and Keep for keeping | all | `screens/library/sheet-index.tsx`, `screens/builder/select-line.tsx`, `screens/receive/commands.tsx` |
| 20 | Nothing shows that a figure in a sheet can be tapped | 1 | `screens/sheet/reading-list.tsx`, `ui/paper-desk.tsx` |

What works and should survive: search that understands "warrior 2"; Back to the same place in a list; Undo in every message; the figure as the largest thing in
the reading list; the original that can never be changed; Recently deleted.

## What the Save model touches

Counted by name search and by reading. "Must" is my inference from the plan, not a tested change. New files come on top.

| | Files | Lines in them |
|---|---|---|
| Must change or go | 57 | 4,155 |
| To be checked, and perhaps changed | 27 | 2,229 |
| Tests and test helpers that name what changes | 39 | 7,082 |

### Stores and rules (must)

| File | Why |
|---|---|
| `store/db.ts` | A store for drafts. IndexedDB creates it only with a higher `VERSION` |
| `store/session.ts` | The heart of it. Today 300 ms of rest write the object itself. It has to write the draft, and the object only at Save. Also "changed in another tab" (`#separate`), `pagehide` and versions |
| `store/sheet-asana.ts` | An asana inside a sheet saves through the session of the sheet |
| `store/unfinished.ts` | Keeps half-typed text for as long as the page is loaded. Drafts can take its place |
| `store/record.ts` | Only if the general sheet or a draft needs a field |
| `remix/sheet-addition.ts`, `remix/new-sheet.ts` | Save to several sheets in one change, the general sheet, a name for a new sheet |
| `remix/copy.ts` | "Your copy of Ashtanga Primary"; find the copy that exists before making one more |
| `remix/scope.ts`, `remix/pins.ts`, `engine/used-in.ts` | In which sheets an asana is, take it out, bring a changed one into the sheets that were ticked |

### Routes

`router.ts`: `#/asana/:id/edit` is kept under the id of the original until the first change and moves to the new id then (`useAddress`, `follow`). With drafts the address
can stay until Save. `#/sheet/:id/edit/asana/:step` stays or goes with the decision on "Only in this sheet". The Save list needs an address if Back is to close it, as
Share has (`asana/:id/share`). `#/` opens the Library today; that is piece D.

### Screens (must)

| Folder | Files |
|---|---|
| `screens/add-to-sheet` | `sheet-picker.tsx`, `use-add-to-sheet.tsx`, and `styles/add-to-sheet.css`: replaced by Save |
| `screens/asana` | `asana-commands.tsx`, `asana-view.tsx`, `asana-head.tsx`; `sheets-offer.tsx`, `everywhere.tsx`, `everywhere-words.ts`, `spread.ts` (the question "Update them", which the Save list answers) |
| `screens/editor` | `asana-editor.tsx`, `editor-head.tsx`, `used-in.tsx`, `open-work.ts`, `words.ts` |
| `screens/builder` | `builder-head.tsx`, `sheet-builder.tsx`, `open-sheet.ts`, `open-step-asana.ts`, `step-asana.tsx`, `step-details.tsx`, `step.tsx`, `section-list.tsx`, `use-list.tsx`, `only-here-dialog.tsx`, `use-only-here.tsx`, `scope-words.ts` |
| `screens/work` | `first-change.tsx`, `use-leaving.tsx`, `way.ts`, `leaving.ts`, `use-work.tsx`, `use-address.tsx`, `work-messages.tsx`, `words.ts` |
| `screens/library` | `asana-index.tsx`, with `ui/index-card.tsx` (plus and long press) |
| `screens/my-work` | `my-work.tsx`, `panel.tsx`, `work-row.tsx`, `use-changes.tsx` |
| others | `screens/sheet/sheet-head.tsx`, `screens/words.ts`, `kit/container-blocks.tsx`, `llms.txt` |

### To be checked

- Store and backup: `store/objects.ts`, `change.ts`, `settings.ts`, `open-work.ts`, `backup.ts`, `engine/backup-file.ts`, `engine/settings.ts`, `screens/my-work/use-backup.tsx`, `ui/update.tsx`. A backup holds stored objects, so a draft is in none unless that is added.
- The same session elsewhere: `screens/print/use-print-choices.tsx`, `open-print.tsx`; `screens/collection/collection-head.tsx`, `collection-editor.tsx`, `open-collection.ts`. Print and collections save by themselves today. With a Save button only for asanas and sheets, the app has two rules.
- Lists and trail: `screens/my-work/opening-tab.ts`, `starting-points.tsx`, `recently-deleted.tsx`; `screens/library/own-asanas.tsx`; `screens/origin/load-origin.tsx`, `review-view.tsx`.
- Received things: `screens/receive/commands.tsx`, `use-storing.tsx`, `screens/work/arrived.ts`, `screens/sheet/load-sheet.ts`. "Keep" is a third word for save.
- `screens/screen.tsx`, `styles/editor.css`, `styles/sheet.css`.

### Tests and helpers

- Logic: `engine/library.test.ts`, `engine/search.test.ts`, `remix/copy.test.ts`, `new-sheet.test.ts`, `pins.test.ts`, `scope.test.ts`, `sheet-addition.test.ts`, `router.test.ts`, `screens/asana/everywhere-words.test.ts`, `screens/builder/scope-words.test.ts`, `screens/work/leaving.test.ts`, `store/unfinished.test.ts`
- Browser, store: `store/session.browser.test.ts`, `session-sheet.browser.test.ts`, `ui/update.browser.test.ts`
- Browser, screens: `add-to-sheet`, `asana-view`, `everywhere`, `keeping`, `step-asana`, `collection`, `choose`, `editor`, `first-object`, `review`, `receive`, `settings`, `sheet-view`, and `access/scenario-a`
- `tests/browser`: `first-change.ts`, `builder-tab.ts`, `session-tab.ts`, `access/objects.ts`, `access/work.ts`
- `tests/scenarios`: `own-asana`, `one-sheet`, `handout`, `colleague`, `teacher.ts`

The list comes from a search for the names and words that change. Other browser tests that wait for a change to be stored by itself can fail too; only a run shows it.

### Documents with the old rule

`docs/concept/studio.md` (lines 130, 150 to 165, 305, 353), `docs/design/README.md` (lines 164, 178, 201, 212, 265 to 268), `docs/concept/studio-wireframe.html`.

### What the plan has to decide before the build

1. **The general sheet** has no identity today: a sheet is only an id and a name, and a name can be changed. It needs a fixed id or a setting, and a rule for deletion.
2. **Untick when the asana is in a sheet twice.** A sheet may hold it at several steps, with side, hold and note of their own. One untick would take all of them.
3. **"Saved" after a change inside a sheet.** The changed asana has another id than its original, so the page of the original would say it is not saved there.
4. **Saving an edit again.** Each sheet holds its own copy of the drawing. Save has to say whether ticked sheets get the new one; today that is the question "Update them".
5. **The builder.** The plan speaks of Save for an asana. Order, hold, sections and names of a sheet are stored by themselves today; whether that stays is open.
6. **Is an asana saved to a sheet also in My work?** Today the two are separate objects, and "Only in this sheet" exists because of it.
7. **Undo of Save** over several sheets can use what `everywhere.tsx` does today: one change of the store, one Undo.

## Not confirmed

- No real person was watched, and no real iPhone or Safari was used. Touch was Chromium's emulation.
- The printed paper. `window.print` was replaced by a counter.
- "Update them" and "Swap this one in" on the asana page were read in the code and not walked.
- Taps 14 to 16 of user 4 and all of `u6` go beyond the five walks asked for.
- Service workers were blocked, so nothing here says how the installed app behaves without a connection.

The scripts are on the test machine in `flow-today-2027/` (`walk.mjs`, `run1` to `run4`). `run2` holds `u6`, `run3` the laptop walk of user 1, `run4` user 4, `run1` all others.
