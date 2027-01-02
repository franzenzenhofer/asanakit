# E11 - Save, sheets and your own copies

Status: closed. Since 2027-01-02 the open tickets are closed or moved into E17 (`E17-the-new-studio.md`), which says where each one went. The owner's order of 2027-01-01. The rules are in `docs/concept/save.md`; where this epic and `docs/concept/studio.md` differ, this epic wins.

One word for keeping something: **Save**, and it always means "save to a sheet". Everybody has the sheet General. What is changed is yours, and says so. The original never changes.
The word "fork" is never shown.

### E11-01 The database begins again when the format changes
- Goal: nobody ever sees a complaint about work of an older format.
- Why: on the owner's phone My work was full of red boxes about format 3. Keeping old work and complaining about it is legacy.
- Files: `apps/studio/src/store/db.ts`, `store/objects.browser.test.ts`.
- Steps: the version of the database is made of the format version and the shape of the stores; any other version is emptied, without a message.
- Proof: a browser test with a database of an earlier Studio opens an empty one. On the live site no such box is left.
- Depends on: nothing. Size: S.

### E11-02 Drafts
- Goal: a change that was not saved is never lost and never in a sheet.
- Why: today 300 ms after a change a copy is stored, and nobody is told.
- Files: `apps/studio/src/store/` (`drafts.ts` (new), `db.ts`, `session.ts`, `unfinished.ts`).
- Proof: change, wait, close, open again offline: the draft is there, and every sheet is the same byte for byte.
- Depends on: E11-01. Size: M.

### E11-03 Where an asana is saved
- Goal: for the asana on the screen the app knows every own sheet and step that shows exactly this content.
- Files: `apps/studio/src/engine/`, `remix/scope.ts`, `remix/pins.ts`.
- Proof: one variation in three sheets, twice in one of them, after a reorder and a rename.
- Depends on: E11-01. Size: M.

### E11-04 The plan of a Save, written as one
- Goal: ticks go in, one list of changes comes out, and all of it is stored or nothing.
- Files: `apps/studio/src/remix/save.ts` (new), `remix/copy.ts`, `remix/sheet-addition.ts`, `remix/new-sheet.ts`, `store/objects.ts`.
- Steps: General with a fixed id; new sheet with a name; replace at a step; take out; "Your copy of <series>", found again after a rename; one Undo for everything.
- Proof: a fault in the third of four places writes nothing; Undo brings back every sheet byte for byte; a change of one step of two leaves the other.
- Depends on: E11-02, E11-03. Size: L (split: General and sheets, then copies of series).

### E11-05 Backup and restore with drafts
- Goal: a backup on an empty device brings back sheets, variations, drafts and settings.
- Files: `apps/studio/src/engine/backup-file.ts`, `store/backup.ts`, `docs/spec/`.
- Proof: round trip in a real browser.
- Depends on: E11-04. Size: S.

### E11-06 The Save button
- **Built on the Save branch. Goes live with E17-36.**
- Goal: one tap saves an unchanged asana to General; the button then says Saved.
- Files: `apps/studio/src/screens/asana/`, `screens/save/` (new); `screens/add-to-sheet/` goes.
- Steps: every state of the table in `docs/concept/save.md`, section 2, with Undo and "Other sheets" in the message.
- Proof: a browser test for each state.
- Depends on: E11-04, E12-02. Size: M.

### E11-07 The list "Save to"
- **Built on the Save branch. Goes live with E17-36.**
- Goal: put an asana into any sheets, a new one too, take it out again, and see what is replaced.
- Files: `apps/studio/src/screens/save/`, `router.ts`.
- Steps: `docs/concept/save.md`, section 3. Back closes it. Search from 8 sheets on.
- Proof: browser tests: three ticks and one Undo; new sheet with a name in place; untick the last place, and the variation is still under Your variations.
- Depends on: E11-06. Size: M.

### E11-08 Edit, then Save
- **Built on the Save branch. Goes live with E17-36.**
- Goal: everything about an asana can be changed, its name too, and only Save puts it into a sheet.
- Files: `apps/studio/src/screens/editor/`, `screens/work/`.
- Steps: Save in place of Done; the name at the top; leaving keeps the draft and asks nothing; "Continue editing"; "Discard changes" with Undo.
- A draft is found by sheet, section and step. When the steps of the sheet have moved, the step still offers "Continue editing":
  the draft is then found by sheet and asana. The test moves the step first.
- Proof: `tests/scenarios/own-asana.browser.test.ts` rewritten: change an arm in Warrior II, name it, save it to a new sheet, in fewer taps than the 9 of today.
- Depends on: E11-07. Size: L (split: session and leaving, then name and words).

### E11-09 Your copy of a series
- **Built on the Save branch. Goes live with E17-36.**
- Goal: an edited asana saved into a bundled series, or a series that is saved or edited, becomes "Your copy of <series>", made by itself and said in one line.
- Files: `apps/studio/src/screens/sheet/`, `screens/builder/`.
- Steps: rename at once or later; a second Edit finds the copy and does not make another one without being asked; "Make another copy".
- Proof: scenario: one asana of Ashtanga swapped for an easier variation, the original the same, the copy renamed and found again.
- Depends on: E11-07. Size: M.

### E11-10 Whose it is, always visible
- **Built on the Save branch. Goes live with E17-36.**
- Goal: nobody takes a variation for the original.
- Files: `apps/studio/src/ui/owner-mark.tsx` (new) and every place that shows a name.
- Steps: one small mark with "Your variation", "Your version of <series>", "Your sheet", "Draft", "Shared with you"; "View original" beside it. A rename does not lose it. The suffix ", variation" goes.
- Proof: a test walks Home, Asanas, sheet, asana, editor, list and search, and finds the mark on each.
- Depends on: E11-06. Size: M.

### E11-11 A sheet made and arranged by hand
- **Closed on 2027-01-02, moved: E17-27a, E17-27b, E17-27c, E17-25b.**
- Goal: New sheet asks for a name at once; rename, order, sections and removing an asana are one tap away from the sheet.
- Why: today "New sheet" never asks for a name, and removing an asana takes Edit, step, More, Remove.
- Files: `apps/studio/src/screens/builder/`, `screens/sheet/`.
- Proof: browser test with counted taps. Size: M.
- Depends on: E11-10.

### E11-12 What goes
- **Closed on 2027-01-02, moved: E17-05a, E17-05c, E17-05d, and its words to E17-10a to E17-10i.**
- Goal: one way for each thing.
- Steps: remove "Add to sheet", plus and long press in the catalogue, "Only in this sheet", "Update them", "Swap this one in", "Keep", collections in the Studio, the page for another drawing. Files are downloaded, never "saved". `docs/concept/studio.md` and the wireframe lose what is no longer true.
- Proof: a test finds none of these words in the app; no unused file is left.
- Depends on: E11-06 to E11-11. Size: M.
