# Spec: Save (piece C)

Binding for what is stored and when. The words on the screen, the order of the rows and the look are in [flow.md](../design/flow.md)
and [look.md](../design/look.md), and they win over the examples here. Reasons: `docs/roadmap/E11-save-and-sheets.md` and `docs/roadmap/research-2027-01/`.
No legacy: the database gets a new version and starts empty; no stored work, backup or link of an older shape is read. Nothing old stays beside the new.

## 1. Objects

| Thing | What it is |
|---|---|
| Sheet | An own `sheet` document, as today. Autosaves in the builder, with undo, as today: order, sections, breaths, notes, name |
| General | An own sheet with the fixed id `general`, name "General". Made by the first Save into it. Can be renamed, emptied, printed; not deleted |
| Your copy | An own sheet whose origin is a bundled series (`derivedFrom`, as today). First name "Your copy of <series>" |
| Your variation | An own `pose` document. The store has its latest version. Each sheet embeds the exact version that was saved into it |
| Draft | New store `drafts`. Unfinished change of one asana: id, source (pose id + hash, and sheet id + step place when it was opened from a step), the working document with its base, half-typed text, time. At most one draft for one source |

Collections go: screens, routes, tabs, store code and tests of the Studio. The engine and the CLI keep the kind.

## 2. Saved or not

An asana on the screen is **saved** when a step of an own sheet shows exactly this content (pose id and content hash). Computed from the sheets, never stored.

| On the screen | Button | One tap |
|---|---|---|
| In no own sheet | Save | Saves to General at once. Message: "Saved to General." with Undo and "Other sheets" |
| In one or more own sheets | Saved (with tick) | Opens the list |
| In the editor, with a change | Save | Opens the list, General ticked; opened from a step of an own sheet: that step ticked instead |
| In the editor, no change | as on the asana page | |
| Changed back to the start | no draft is left | |
| A bundled series | Save | Makes "Your copy of <series>", opens it, name field ready |
| A bundled series with own copies | Saved | Opens the list of the copies and "Make another copy" |
| A received sheet or asana | Save | As above; "Keep" goes |
| While writing / after a fault | Saving... / Try again | Nothing ticked is lost |

Turning the figure, Muscles, Back and 3D are ways to look. They change nothing that is saved.

## 3. The list "Save to"

An address of its own, so that Back closes it. Rows, in this order: General; "Your copy of <series>" when opened from a bundled series without one; "New sheet" with a name
field in place; own sheets, last opened first; a search field from 8 sheets on.

- A tick means: this exact asana is, or will be, in this sheet. New ones go to the end of the last section.
- A sheet that has an earlier version, or, unless it is General, the original this was made from, shows: "Replaces <name>, step 8". Ticking replaces. Several such steps: each is a row of its own below the sheet.
- Untick takes it out. In a sheet that has it several times, each step is a row of its own. A step with an own note says so in the row.
- A new name typed under "New sheet" ticks that and unticks General, unless the teacher ticked General by hand.
- Save writes all of it in one transaction, with the draft removed in the same one. One Undo takes all of it back. Message names the sheets: "Saved to Tuesday beginners and 1 more."
- Nothing ticked and nothing to take out: Save stores the variation alone; it is then found under Asanas, Your variations.
- A sheet changed in another tab meanwhile: nothing is written, the list is read again, the ticks stay, one line says so.

One variation in several sheets keeps one id. Two different versions in one sheet: the one that is changed for a single step gets an id of its own.

## 4. Name and mark

- A new variation has the name of its original, no suffix. The name is a field at the top of the editor. Empty is refused.
- One component draws the mark everywhere (outlined person, decoration for screen readers) with these words: "Your variation", "Your copy of <series>", "Your sheet", "Draft",
  "Shared with you". Link beside it: "View original". It is never lost by a rename.

## 5. Leaving, deleting

- Every way out of the editor keeps the draft and asks nothing. Editor menu: "Discard changes", with Undo.
- The asana page says "Continue editing" when it has a draft. Home lists drafts.
- A page that cannot store the draft keeps it on the screen and says why.
- "Delete variation" says in how many sheets it is: "It stays in 2 sheets." It can be restored from Recently deleted.
- Deleting a sheet never deletes a variation.
- A backup holds sheets, variations, drafts and settings.

## 6. Editing a bundled series

Edit on a series opens its builder. The first change makes "Your copy of <series>", and the line under the title says so at once. If an own copy exists, Edit asks:
"Open your copy" or "Make another copy".

## 7. Goes

Add to sheet (button, dialog, plus and long press in the catalogue; quick adding stays inside the builder), "Only in this sheet", "Update them", "Swap this one in", "Your first change makes
your own copy", the suffix ", variation", "Keep", Collections, the page for another drawing of a library asana: a step opens the exact drawing it shows, with "View newer drawing" when there is one.
Files are "downloaded", never "saved".

## 8. Two parts

**C1, storage and rules, no screen.** `store/db.ts` (drafts, new version), `store/drafts.ts`, `remix/save.ts` (plan of a Save: ticks in, one list of changes out, pure), `engine/` membership
(in which steps of which sheets is this exact content), General, names of copies, backup with drafts. The functions of old rules stay until C2 removes their last caller.
Tests first, real IndexedDB in browser tests, no mocks. Must be proven: (a) change, wait, close, reopen offline: draft there, every sheet byte for byte the same; (b) one variation in three sheets, twice in
one, change one step: only that step differs; (c) a Save into four places with a fault in the third writes nothing; (d) Undo brings back every sheet byte for byte; (e) backup onto an empty device restores all of it.

**C2, screens.** After the look is decided: asana page, editor, list, builder, marks, words, removal of everything in 7.

## Decisions of C1

Made while the storage and the rules were built. Where the text above is silent or says two things, this is what the code does.

1. **One step changed, the other keeps the old version.** A sheet has an id once. When a Save leaves another version of the same variation at a step of a ticked sheet, the changed
   one becomes a variation of its own, with a new id, in every sheet of that Save. So the page of what was saved says "Saved", and the old variation keeps its id, its text and its other
   sheets. `planSave` gives the id that was saved, which can differ from the one on the screen.
2. **What can be replaced.** A sheet offers one thing: its other version of this asana; without one, the nearest original that it shows (the parent, then the parents of that, then the
   base). An asana of the Library that was not changed replaces only another drawing of itself, at all its steps together.
3. **The first ticks.** When General is ticked by default and has several steps to replace, all of them are ticked.
4. **A step keeps its label** when its asana is replaced, as it keeps side, hold, breath, note and view. Only a side goes, when the new asana has none.
5. **Everything saved is among the asanas too**, unless it is an unchanged one of the Library. So taking it out of its last sheet never loses it, also when it was deleted before or had been
   in that sheet only. An asana that somebody sent is stored as received.
6. **The latest version is the last one saved.** Whoever changes an older version out of a sheet and saves it makes that the latest. The one before is among the earlier versions. Ticking an older
   version without changing it leaves the latest as it is.
7. **A draft belongs to the id of the asana and the step**, not to the version. When the original gets a newer drawing, its page still finds the draft, which carries its own start and base.
   "Changed back to the start" goes by content; only words that are half typed keep a draft then.
8. **A draft that another tab has changed or ended** is not written over. The screen keeps the work and has the fault; `keepMine` writes it after the teacher said so.
9. **Undo of a Save is whole or refused.** When one of its sheets, or the draft, was changed since, nothing is taken back.
10. **A list that is read again** keeps its ticks. Where another tab has put the asana meanwhile, it is ticked, so that Save does not take it out.
11. **General of somebody else** gets an id of its own when it is received. General from a backup is the teacher's own. The store refuses to delete General.
12. **A second copy of a series** is "Your copy of <series> 2". A copy of something that is called "Your copy of ..." does not say it twice.
13. **Last opened** is a small store of its own, `recent`, on this device only and in no backup.
14. **A backup that brings a draft** where this device has another one for the same asana leaves the one of this device, and Import names it. Drafts are stored in
    one step with the sheets and asanas. When Import keeps two versions of an asana, the draft belongs to the one that has the id, and a Save of it leaves the version before under Earlier versions.

## Decisions of the button and the list

1. **General collects; nothing is replaced there except an older version of the same variation.** A variation comes beside its original. This also holds for a variation that was
   begun at a step of General. In every other own sheet it can take the place of its original, as the row says. The message after one tap is "Saved to General." and no more.
   Beside General the list names no steps; only a note of the teacher, which would go with the step, is named.
2. **A name for a new sheet takes the tick from General** only where that was set by itself. Where the asana is in General already, the tick stays, or naming a sheet would take it out.
3. **A tick at New sheet without a name** is asked for its name. No sheet is called "New sheet" by this list.
4. **Your copy of a series** is offered when the asana was opened from that series and no copy of it exists. An unchanged asana is in the copy already, so the tick makes the copy as it is.
5. **A search hides and forgets nothing.** What is ticked stays ticked and is saved. General, the copy and New sheet are always in view.
6. **Settings that cannot be used** make no sheet, so General and New sheet are missing when they would have to be made. The sheets that are there can be ticked.
7. **After a fault** the button says "Try again" and does the same once more.
8. **A way through Settings loses nothing.** The list has an address of its own, so Back leads to it again, scrolled as before. The ticks and the name of the new sheet
   are kept with that entry of the history until the list is saved or closed.
9. **Two sheets of one name** say below it when each was changed, as "Changed today at 14:05". Any other sheet says nothing of the kind.

## Decisions of the editor

1. **After a Save the page of the saved asana is shown**, with the message and its Undo. It takes the place of the editor, so Back never leads into an editor whose draft is gone.
   Undo makes the draft again. Where the Save had made the variation, its page would be empty then, so Undo leads back to the editor.
2. **The editor draws an asana in the style the teacher chose**, also one of a step. The style of a sheet belongs to its pages.
3. **Exact place first.** The draft of a step is the one with its sheet, section and step. Only when there is none, a draft of the same asana in this sheet counts, and only
   when its own place shows something else now. So two steps with the same asana never share a draft.
4. **A text under Precise that is half typed** is in the draft. It has to be finished or taken back before Save, which says so; leaving asks nothing.
5. **No offer to update other sheets after a change.** The list shows every sheet that has the asana as it was, and the tick does it. "Update them" and "Swap this one in" are gone with this.
6. **A draft outlives its step.** When the step was moved, Home opens the draft where the step stands now. When the step was taken out, or the sheet deleted, the draft is an asana of its
   own: Home leads to its editor, Save ticks General, and nothing is said about the lost step. This works also when the original was in that sheet alone, because the draft has all of it.
7. **The place for "Discard changes" is there from the start**, so the figure does not move under a finger at the first change.

## Decisions of the copy of a series

1. **The builder of a series shows its own name until something is changed.** Then the title is "Your copy of <series>", and the mark under it says "Your sheet", with "View original". Opening alone stores nothing.
2. **Edit asks only when a copy is there**, on the page of the series. The question names the copy as the teacher called it: the last changed one, when there are several. It is found by its
   origin, so a new name does not hide it. Where nothing is stored yet, or nothing can be read, Edit opens the builder at once.
3. **A received sheet keeps its name** in the copy that the first change makes. Only a bundled series is called "Your copy of".

## Decisions of the mark

1. **One file decides the words** (`src/ui/owner-words.ts`) and one component draws them (`src/ui/owner-mark.tsx`, all of its look in `owner-mark.css`).
2. **What belongs to the Library has no mark.** So every mark means: this is not the original.
3. **Nothing is said twice.** A sheet whose title begins with "Your copy of" is marked "Your sheet". As soon as it has another name, the mark says "Your copy of <series>".
4. **Tiles and small rows say "Yours"** for everything that was made here. "Shared with you" and "Draft" stay as they are, because they mean something else.
5. **"View original" leads to the page "Where it comes from"** of a stored asana or sheet, which shows the original and the differences. In the editor of an asana of the Library it leads to
   that asana. Where the original cannot be opened there is no link. Inside something that is one link or button as a whole there is none either.
6. **An asana that only its sheet has** is marked like the sheet: "Your variation" in an own one, "Shared with you" in a received one.
