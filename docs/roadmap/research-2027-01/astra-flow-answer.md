## 1. Save and Saved

**The most important rule is that Saved describes the exact asana on the screen.** A teacher who changes Warrior II must never see Saved merely because the original Warrior II is somewhere in their work.

The second rule is that a sheet is an ordered practice. A checkbox alone cannot describe everything a teacher might want to do to it.

### The button

| State | Button | One tap does this | What the list shows |
|---|---|---|---|
| Original, nowhere saved | **Save** | Saves to General immediately. | General checked when reopened. |
| Saved in General only | **Saved ✓** | Opens the list. | General checked. |
| Saved in one other sheet | **Saved ✓** | Opens the list. | That sheet checked. General unchecked. |
| Saved in several sheets | **Saved ✓** | Opens the list. | Every sheet containing this exact version checked. |
| Saved twice in one sheet | **Saved ✓** | Opens the list. | That sheet checked, with “2 places” and a disclosure. |
| Original, with a saved variation | **Save** | Saves the original to General, unless already saved itself. | The variation is a separate item. |
| Editor opened, nothing changed | **Save** or **Saved ✓** | Same as the asana page. | Same membership. Opening Edit creates nothing. |
| First edit of an original | **Save** | Opens “Where to?” | General preselected. Other sheets offered. |
| Existing variation edited again | **Save** | Opens “Where to?” | Existing locations identified as “Earlier version”. No automatic replacement. |
| Edited from a personal sheet | **Save** | Opens “Where to?” | The tapped step preselected for replacement. |
| Opened from a personal sheet, unchanged | **Saved ✓** | Opens the list. | Current sheet first, with section and step. |
| Opened from a bundled series, unchanged | **Save** or **Saved ✓** | Normal behavior according to personal membership. | General and personal sheets, plus the option to make a copy of the series. |
| Edited from a bundled series | **Save** | Opens “Where to?” | General preselected, with “Your copy of Ashtanga Primary” immediately below it. |
| Whole bundled series | **Save** | Makes an independent personal sheet and opens it. | Offers Rename. |
| Whole series already copied | **Saved ✓** | Opens the existing copy or a choice of copies. | Also offers “Make another copy”. |
| Resumed draft | **Save** | Opens the list with the previous intended destinations. | Rechecks whether those destinations still exist. |
| All edits undone | **Save** or **Saved ✓** | Returns to the original membership state. | No empty variation remains. |
| Membership still loading | **Checking...** | Disabled briefly. | Never guesses that the asana is unsaved. |
| Write in progress | **Saving...** | Prevents another submission. | Selections stay visible. |
| Write failed | **Try again** | Retries the same operation. | Preserves every selection and the draft. |
| Required data invalid | **Save** | Reveals and focuses the problem. | No sheet changes. |

I would make one deliberate distinction in the plan. **Saving an unchanged asana is immediate. Saving an edit opens the destination list first.** Otherwise the teacher who wants a changed asana in a new sheet has to discover that the way forward is to press the button that says the job is finished.

### The list

For a changed Warrior II opened from the series, I would build this.

```text
Where to?                         Close

Warrior II
Your variation

[x] General

[ ] Your copy of Ashtanga Primary
    Makes a copy of the series

+ New sheet

Your sheets
[ ] Tuesday beginners
    Original at step 8

[ ] Thursday evening
[ ] Workshop

                              [ Save ]
```

- **General** is a real sheet. It can be opened, arranged, printed and emptied.
- **New sheet** opens an inline name field. Entering a name selects the new sheet and clears the automatic General selection. A teacher who deliberately selected General keeps it.
- An empty destination adds the asana at the end of the last section. The row can disclose a section chooser.
- A destination containing the source offers **Replace step 8** and **Add another step**.
- A destination containing this exact version can be unticked. Multiple occurrences expand into individual steps.
- Changes to the list are applied together with **Save**. When the only action is removal, the final command reads **Remove**.
- Closing the list cancels its pending changes. After a successful write, offer **Undo** and **Open sheet**.

Keep General and New sheet visible above a long list. Add search once the list exceeds the available screen.

Today the picker takes one destination, the addition appends to the last section, and the general update dialog defaults to all sheets. Those are three separate behaviors to replace with one destination model.

**Files** · [asana-commands.tsx](https://github.com/franzenzenhofer/asanakit/blob/06ac05225dab1887bed87b27b0bebb4c361b65a5/apps/studio/src/screens/asana/asana-commands.tsx), [sheet-picker.tsx](https://github.com/franzenzenhofer/asanakit/blob/06ac05225dab1887bed87b27b0bebb4c361b65a5/apps/studio/src/screens/add-to-sheet/sheet-picker.tsx), [sheet-addition.ts](https://github.com/franzenzenhofer/asanakit/blob/06ac05225dab1887bed87b27b0bebb4c361b65a5/apps/studio/src/remix/sheet-addition.ts), [everywhere.tsx](https://github.com/franzenzenhofer/asanakit/blob/06ac05225dab1887bed87b27b0bebb4c361b65a5/apps/studio/src/screens/asana/everywhere.tsx).

## 2. Cases the plan does not answer

### A. I edit an asana that stands in three sheets

Suppose Tuesday, Thursday and Workshop all contain my short-stance Warrior II.

I open Tuesday and raise its arm.

The destination list should say:

```text
[x] Tuesday
    Replace step 8

[ ] Thursday
    Replace step 12

[ ] Workshop
    Replace steps 3 and 7

[ ] General
    Add another variation
```

Tuesday changes. Thursday and Workshop retain their exact prior drawings. If I select all three, one Undo restores all three.

Opening the edit directly from the asana catalogue gives no particular sheet priority. General is the default there.

The current [spread.ts](https://github.com/franzenzenhofer/asanakit/blob/06ac05225dab1887bed87b27b0bebb4c361b65a5/apps/studio/src/screens/asana/spread.ts) and [pins.ts](https://github.com/franzenzenhofer/asanakit/blob/06ac05225dab1887bed87b27b0bebb4c361b65a5/apps/studio/src/remix/pins.ts) already contain useful pieces of this logic. Move the decision before the write.

### B. The same asana occurs twice in one series

This is already real. [Sun Salutation A](https://github.com/franzenzenhofer/asanakit/blob/06ac05225dab1887bed87b27b0bebb4c361b65a5/packages/library/poses/sheets/surya-namaskara-a.sheet.yaml#L7-L20) contains Uttanasana at steps 3 and 9, in a section repeated five times.

Tapping the second occurrence should produce:

```text
Your copy of Sun Salutation A

[ ] Step 3
[x] Step 9

Applies to all 5 rounds.
```

Editing one occurrence in one round requires making that round independent first. Otherwise there is no distinct step to change.

A second real case is [Warrior II in Ashtanga Primary](https://github.com/franzenzenhofer/asanakit/blob/06ac05225dab1887bed87b27b0bebb4c361b65a5/packages/library/poses/sheets/ashtanga-primary.sheet.yaml#L72-L76). Left and right are separate steps. In [Hatha Beginner](https://github.com/franzenzenhofer/asanakit/blob/06ac05225dab1887bed87b27b0bebb4c361b65a5/packages/library/poses/sheets/hatha-beginner.sheet.yaml#L19-L25), one step specifies both sides.

The interface must distinguish those cases. A change to one side of a combined step requires splitting it.

**Files** · [scope.ts](https://github.com/franzenzenhofer/asanakit/blob/06ac05225dab1887bed87b27b0bebb4c361b65a5/apps/studio/src/remix/scope.ts), [step-asana.tsx](https://github.com/franzenzenhofer/asanakit/blob/06ac05225dab1887bed87b27b0bebb4c361b65a5/apps/studio/src/screens/builder/step-asana.tsx).

### C. I unsave the last place containing my variation

Keep the variation as a draft.

> Removed from Tuesday. Your variation is in Drafts. **Undo**

There should be exactly one explicit way to destroy the teacher's work, **Delete variation**, with recovery through Recently deleted.

For an unchanged bundled asana, removing its last occurrence simply returns the button to Save.

Deleting an entire sheet needs the same protection for variations that would otherwise disappear.

**Files** · [trash.ts](https://github.com/franzenzenhofer/asanakit/blob/06ac05225dab1887bed87b27b0bebb4c361b65a5/apps/studio/src/store/trash.ts), [use-changes.tsx](https://github.com/franzenzenhofer/asanakit/blob/06ac05225dab1887bed87b27b0bebb4c361b65a5/apps/studio/src/screens/my-work/use-changes.tsx).

### D. I leave the editor without saving

Back, the logo, Settings, browser navigation and closing the app must all leave the same durable draft.

- Back returns to where I started.
- The original page says **Continue editing** when an applicable draft exists.
- Home offers **Continue editing Warrior II**.
- The editor offers **Discard changes** behind its secondary menu.
- Print and Share use the committed version until the teacher explicitly saves the draft.

No confirmation on ordinary departure. A failed draft write is the exception. Keep the work visible and explain the failure.

Today's [use-leaving.tsx](https://github.com/franzenzenhofer/asanakit/blob/06ac05225dab1887bed87b27b0bebb4c361b65a5/apps/studio/src/screens/work/use-leaving.tsx) saves on both ways out, and [way.ts](https://github.com/franzenzenhofer/asanakit/blob/06ac05225dab1887bed87b27b0bebb4c361b65a5/apps/studio/src/screens/work/way.ts) can replace the original behind the editor with the copy. Both behaviors need changing.

### E. I save into a series that already has my copy

Find the copy through its origin identity, including after a rename.

```text
Your copy of Ashtanga Primary

[x] Monday Mysore
    Replace Warrior II, left

[ ] Make another copy
```

If multiple copies exist, ask which one. If the matching original step has been moved, follow it. If it has been deleted or replaced, offer a position. Never silently recreate an entire series.

**Files** · [copy.ts](https://github.com/franzenzenhofer/asanakit/blob/06ac05225dab1887bed87b27b0bebb4c361b65a5/apps/studio/src/remix/copy.ts), [sheet-addition.ts](https://github.com/franzenzenhofer/asanakit/blob/06ac05225dab1887bed87b27b0bebb4c361b65a5/apps/studio/src/remix/sheet-addition.ts).

### F. Other decisions worth making before the mockups

| Situation | My recommendation | File under `apps/studio/src` |
|---|---|---|
| A teacher taps an embedded variation in a sheet | Open the exact displayed version, with the originating step remembered. Today's reader supplies links only for library pins. | [engine/sheet-reading.ts](https://github.com/franzenzenhofer/asanakit/blob/06ac05225dab1887bed87b27b0bebb4c361b65a5/apps/studio/src/engine/sheet-reading.ts#L105-L140) |
| The library drawing has changed since the sheet was made | Open the sheet's drawing. Offer **View newer drawing** separately. | [screens/sheet/step-address.ts](https://github.com/franzenzenhofer/asanakit/blob/06ac05225dab1887bed87b27b0bebb4c361b65a5/apps/studio/src/screens/sheet/step-address.ts) |
| I want the same pose again | **Add another step** is explicit. Repeated Save never creates duplicates. | [engine/sheet-edits.ts](https://github.com/franzenzenhofer/asanakit/blob/06ac05225dab1887bed87b27b0bebb4c361b65a5/apps/studio/src/engine/sheet-edits.ts) |
| I remove a pose with a teaching note | Show the affected step and note before removal. Offer Undo. | [screens/builder/step-details.tsx](https://github.com/franzenzenhofer/asanakit/blob/06ac05225dab1887bed87b27b0bebb4c361b65a5/apps/studio/src/screens/builder/step-details.tsx) |
| I make a variation of a variation | Preserve its immediate parent in the origin trail and retain the original base for drawing. | [remix/copy.ts](https://github.com/franzenzenhofer/asanakit/blob/06ac05225dab1887bed87b27b0bebb4c361b65a5/apps/studio/src/remix/copy.ts) |
| I turn the figure in 3D | Treat orbit as temporary inspection. It leaves Saved unchanged. | [screens/asana/asana-commands.tsx](https://github.com/franzenzenhofer/asanakit/blob/06ac05225dab1887bed87b27b0bebb4c361b65a5/apps/studio/src/screens/asana/asana-commands.tsx) |
| Someone shares a practice with me | Opening stays read-only. Save makes my independent sheet. | [screens/receive/commands.tsx](https://github.com/franzenzenhofer/asanakit/blob/06ac05225dab1887bed87b27b0bebb4c361b65a5/apps/studio/src/screens/receive/commands.tsx) |
| General is empty | Keep it available in the picker. Omit it from Continue until used. Prevent deleting the default sheet itself. | [remix/new-sheet.ts](https://github.com/franzenzenhofer/asanakit/blob/06ac05225dab1887bed87b27b0bebb4c361b65a5/apps/studio/src/remix/new-sheet.ts) |
| Drawing settings change | Apply immediately to browsing and as defaults for new sheets. Preserve existing sheet print choices. Offer explicit application to an existing sheet in Settings. | [engine/settings.ts](https://github.com/franzenzenhofer/asanakit/blob/06ac05225dab1887bed87b27b0bebb4c361b65a5/apps/studio/src/engine/settings.ts) |

One more distinction matters. Changing a hold from five breaths to three is a **step edit**. Raising an arm is an **asana edit**. The first can remain an ordinary undoable sheet operation. The second needs the variation and Save flow.

## 3. Whose variation, whose series?

Use one small outlined person symbol, drawn with the same pen weight as the other interface icons. Place it before a permanent ownership label. Keep the symbol decorative for screen readers.

I would use these exact words.

| Object | Title | Ownership line | Link |
|---|---|---|---|
| Bundled asana | Warrior II | Original | |
| Personal variation | Warrior II, short stance | ♙ Your variation | View original |
| Bundled series | Ashtanga Primary | Original series | |
| Personal copy, initially | Your copy of Ashtanga Primary | ♙ Your version | View original |
| Personal copy, renamed | Monday Mysore | ♙ Your version of Ashtanga Primary | View original |
| Personal sheet from scratch | Tuesday beginners | ♙ Your sheet | |
| Received sheet | Tuesday beginners | Shared with you | View source |
| Unfinished variation | Warrior II | ♙ Draft | View original |

The symbol above is a text placeholder for the outlined person.

Three rules:

- Ownership survives renaming. It belongs to the record.
- **Saved** and **Your variation** describe different things. An original can be saved. A variation can be a draft.
- Repeat the mark on search results, Continue, destination lists, sheet steps and comparisons. A personal series can contain entirely original poses.

Drop the automatic `, variation` suffix. Let the teacher name the variation immediately by tapping its title. The ownership line already explains it.

Today's suffix is introduced in [copy.ts](https://github.com/franzenzenhofer/asanakit/blob/06ac05225dab1887bed87b27b0bebb4c361b65a5/apps/studio/src/remix/copy.ts#L32-L43). Ownership wording is spread across [words.ts](https://github.com/franzenzenhofer/asanakit/blob/06ac05225dab1887bed87b27b0bebb4c361b65a5/apps/studio/src/screens/words.ts), [asana-head.tsx](https://github.com/franzenzenhofer/asanakit/blob/06ac05225dab1887bed87b27b0bebb4c361b65a5/apps/studio/src/screens/asana/asana-head.tsx), [sheet-head.tsx](https://github.com/franzenzenhofer/asanakit/blob/06ac05225dab1887bed87b27b0bebb4c361b65a5/apps/studio/src/screens/sheet/sheet-head.tsx) and [work-row.tsx](https://github.com/franzenzenhofer/asanakit/blob/06ac05225dab1887bed87b27b0bebb4c361b65a5/apps/studio/src/screens/my-work/work-row.tsx). Give all four one shared component.

## 4. Start screen at 390 × 844

These are proposed text layouts. Vertical positions are approximate CSS pixels. Each series row uses actual figures from the series. The drawing is the invitation to open it.

### First visit

```text
  0 ┌─────────────────────────────────┐
    │                                 │
 48 │ asanakit                     ⚙  │
    │                                 │
112 │ [        New sheet            ] │
    │                                 │
192 │ Series                          │
    │                                 │
236 │     [ three large figures ]     │
340 │ Sun Salutation A              › │
    │                                 │
396 │     [ three large figures ]     │
500 │ Hatha Beginner Flow           › │
    │                                 │
556 │     [ three large figures ]     │
660 │ Ashtanga Primary              › │
    │                                 │
720 │ All series                      │
    │                                 │
764 ├─────────────────────────────────┤
    │       Home          Asanas      │
844 └─────────────────────────────────┘
```

No welcome paragraph. No account invitation. No empty General. No empty draft heading. No tutorial.

New sheet opens a named sheet with the asana picker ready. A teacher can also start by browsing Asanas immediately.

### A later visit

```text
  0 ┌─────────────────────────────────┐
    │                                 │
 48 │ asanakit                     ⚙  │
    │                                 │
112 │ Continue             New sheet  │
    │                                 │
164 │ [pose] Tuesday beginners      › │
    │        12 steps                 │
    │                                 │
260 │ [pose] Monday Mysore          › │
    │        Your version             │
    │                                 │
356 │ [pose] General                › │
    │        6 steps                  │
    │                                 │
452 │ Continue editing Warrior II   › │
    │                                 │
528 │ Series                          │
    │                                 │
576 │     [ three large figures ]     │
680 │ Sun Salutation A              › │
    │                                 │
764 ├─────────────────────────────────┤
    │       Home          Asanas      │
844 └─────────────────────────────────┘
```

Continue should use the most recently **opened** sheets. A teacher who teaches Tuesday's class repeatedly deserves to find it first even when its content hasn't changed.

If someone has only browsed before, show their last opened series under Continue. If there are drafts alone, lead with those.

### Many personal sheets

```text
  0 ┌─────────────────────────────────┐
    │                                 │
 48 │ asanakit                     ⚙  │
    │                                 │
112 │ Continue             New sheet  │
    │                                 │
164 │ [pose] Tuesday beginners      › │
    │        12 steps                 │
    │                                 │
252 │ [pose] Monday Mysore          › │
    │        Your version             │
    │                                 │
340 │ [pose] Restorative            › │
    │        8 steps                  │
    │                                 │
432 │ All sheets (37)     Drafts (3)  │
    │                                 │
508 │ Series              All series  │
    │                                 │
560 │     [ three large figures ]     │
664 │ Sun Salutation A              › │
    │                                 │
764 ├─────────────────────────────────┤
    │       Home          Asanas      │
844 └─────────────────────────────────┘
```

The numbers in the sketches are illustrative.

Cap Continue at three sheets. **All sheets** opens a searchable list with General, ordering, selection, deletion and recovery. Keep series reachable even for the teacher who has made a hundred sheets.

The current [starting-points.tsx](https://github.com/franzenzenhofer/asanakit/blob/06ac05225dab1887bed87b27b0bebb4c361b65a5/apps/studio/src/screens/my-work/starting-points.tsx) hardcodes Hatha Beginner. Replace that with data from the bundled sheets. The existing [my-work.tsx](https://github.com/franzenzenhofer/asanakit/blob/06ac05225dab1887bed87b27b0bebb4c361b65a5/apps/studio/src/screens/my-work/my-work.tsx) sorts by modification time. Opening history needs separate storage.

## 5. Navigation

**Keep two tabs. Call them Home and Asanas.**

| Home | Asanas |
|---|---|
| Continue | Search by English or Sanskrit |
| Personal sheets | Family and level |
| Drafts | Bundled asanas |
| Bundled series | Personal variations |
| New sheet | Saved filter |
| Import | |

The distinction is between preparing a practice and finding a posture. The teacher no longer needs to remember who originally made something to find it.

I would also remove the bottom navigation from individual asana, sheet and editing screens. These screens have a clear parent and need the space for the actual work.

- Logo goes Home.
- Gear opens Settings and returns to the exact previous place.
- Back returns to the specific step, search result or series.
- Save stays within the current task.
- A shared link continues to open its content directly.

A two-tab arrangement with the proposed names is my recommendation. I would test it against a single Home screen with an always-visible **Find an asana** field. The latter is attractive, but it makes the expanded asana catalogue less directly accessible.

Today the router assigns the active navigation place partly through ownership. Remove that dependency. A personal variation opened through Asanas belongs to that browsing journey.

**Files** · [router.ts](https://github.com/franzenzenhofer/asanakit/blob/06ac05225dab1887bed87b27b0bebb4c361b65a5/apps/studio/src/router.ts), [navigation.tsx](https://github.com/franzenzenhofer/asanakit/blob/06ac05225dab1887bed87b27b0bebb4c361b65a5/apps/studio/src/ui/navigation.tsx), [shell.tsx](https://github.com/franzenzenhofer/asanakit/blob/06ac05225dab1887bed87b27b0bebb4c361b65a5/apps/studio/src/ui/shell.tsx), [return-place.tsx](https://github.com/franzenzenhofer/asanakit/blob/06ac05225dab1887bed87b27b0bebb4c361b65a5/apps/studio/src/ui/return-place.tsx).

## 6. What to cut

### Screens and navigation

| Cut | Replacement |
|---|---|
| Library as the opening screen | Home |
| Library's Asanas / Sheets switch | Asanas tab and Series on Home |
| My work as an independent destination | Continue and All sheets |
| My work's Sheets / Asanas / Collections tabs | Sheets on Home, variations in Asanas |
| Automatic opening of the last changed object type | Stable navigation |
| My work's empty introduction and three starting links | First-visit Home |
| Add to sheet dialog | Where to? |
| Separate Only in this sheet dialog | Membership in Where to? |
| Separate Update everywhere dialog | Destination and occurrence selection |
| Separate page explaining that the library drawing differs | Exact sheet drawing with optional comparison |
| Standalone Collections management in the primary interface | Remove from this redesign. Preserve collection file handling where needed for import and exchange. |

I would cut Collections from the everyday product. With General, named sheets, series, copies, drafts and variations, the teacher already has enough kinds of things to understand. Reintroduce organization beyond sheets only after a concrete teaching need emerges.

**Files** · [screen.tsx](https://github.com/franzenzenhofer/asanakit/blob/06ac05225dab1887bed87b27b0bebb4c361b65a5/apps/studio/src/screens/screen.tsx), [library.tsx](https://github.com/franzenzenhofer/asanakit/blob/06ac05225dab1887bed87b27b0bebb4c361b65a5/apps/studio/src/screens/library/library.tsx), [opening-tab.ts](https://github.com/franzenzenhofer/asanakit/blob/06ac05225dab1887bed87b27b0bebb4c361b65a5/apps/studio/src/screens/my-work/opening-tab.ts), [only-here-dialog.tsx](https://github.com/franzenzenhofer/asanakit/blob/06ac05225dab1887bed87b27b0bebb4c361b65a5/apps/studio/src/screens/builder/only-here-dialog.tsx), [sheets-offer.tsx](https://github.com/franzenzenhofer/asanakit/blob/06ac05225dab1887bed87b27b0bebb4c361b65a5/apps/studio/src/screens/asana/sheets-offer.tsx).

### Controls

| Today | Proposed |
|---|---|
| Five style thumbnails on every asana | One live figure in Settings |
| Front / Back / Left / Right / 3/4 / Top | Direct manipulation in 3D. Drawing preferences in Settings. |
| 2D / 3D segmented control | Single **3D** toggle |
| Anatomy as the way to inspect muscles | **Muscles** toggle with working and stretching legend |
| Draw as Anatomy in Precise | Temporary Muscles inspection |
| Camera panel in Precise | Drawing settings, with 3D available for editing depth |
| Seen from in step controls | Sheet-specific drawing settings |
| Style and paper selectors in Print | Settings, with current paper summarized in Print |
| Share and Export occupying the asana header | Secondary menu |
| Plus and long press on every catalogue thumbnail | Open the asana. Retain rapid insertion inside the builder. |
| Done in the asana editor | Save |
| Separate personal and embedded asana editing experiences | One editor with the opening context |
| Full Settings text link on My work | Gear on every main screen |

Keep **Move, Choose, Details and Precise** for now. They perform genuinely different editing jobs. Put Rename directly on the title as well. Keep keyboard-accessible alternatives to dragging and orbiting.

**Files** · [asana-parts.tsx](https://github.com/franzenzenhofer/asanakit/blob/06ac05225dab1887bed87b27b0bebb4c361b65a5/apps/studio/src/screens/asana/asana-parts.tsx), [editor-stage.tsx](https://github.com/franzenzenhofer/asanakit/blob/06ac05225dab1887bed87b27b0bebb4c361b65a5/apps/studio/src/screens/editor/editor-stage.tsx), [precise-muscles.tsx](https://github.com/franzenzenhofer/asanakit/blob/06ac05225dab1887bed87b27b0bebb4c361b65a5/apps/studio/src/screens/editor/precise-muscles.tsx), [print-tools.tsx](https://github.com/franzenzenhofer/asanakit/blob/06ac05225dab1887bed87b27b0bebb4c361b65a5/apps/studio/src/screens/print/print-tools.tsx), [index-card.tsx](https://github.com/franzenzenhofer/asanakit/blob/06ac05225dab1887bed87b27b0bebb4c361b65a5/apps/studio/src/ui/index-card.tsx).

### Words

Remove or replace these throughout, including accessible names and error messages.

| Remove | Use |
|---|---|
| Add to sheet | Save |
| Save to my asanas | Save |
| Mine | Your variation / Your sheet |
| My work | Home / Your sheets |
| Library | Asanas / Series |
| Only in this sheet | The actual sheet and step |
| Your first change makes your own copy. The original stays. | Draft, followed by the ownership label after Save |
| Swap this one in | Replace step 8 |
| Update them / Update all / Leave them | Destination checkboxes |
| Change this asana | Edit |
| Start from a ready sheet | Choose a series |
| Save SVG / Save PNG / Save asana file | Download SVG / Download PNG / Download asana file |
| Save page 1 / Save sheet file | Download page 1 / Download sheet file |
| Keep, for a single received item | Save |

The export wording is easy to overlook. The existing [asana-export.tsx](https://github.com/franzenzenhofer/asanakit/blob/06ac05225dab1887bed87b27b0bebb4c361b65a5/apps/studio/src/screens/export/asana-export.tsx#L16-L21) and [print-bar.tsx](https://github.com/franzenzenhofer/asanakit/blob/06ac05225dab1887bed87b27b0bebb4c361b65a5/apps/studio/src/screens/print/print-bar.tsx#L30-L41) already use Save for unrelated operations.

Keep backup, import, Recently deleted, earlier versions, origin comparison, print, sharing, reorder, duplicate, section insertion and Keep screen on. They belong deeper in their respective tasks.

## 7. A yogic interface without kitsch

My direction would be **a beautifully typeset teacher's practice notebook**. The yoga comes from the figure, its ground, the sequence and the silence around them.

The attached screenshot already has the right ingredients. On the first asana screen, three switch rows, two action bars and the heading compete with the drawing. Removing that competition will do more than changing the palette.

### Buildable specifications

| Property | Recommendation |
|---|---|
| Background | White `#ffffff` or the existing near-white `#fcfbf7`. One continuous surface. |
| Ink | Existing `#1a1817`. Supporting text `#57534d`. |
| Accent | Keep `#303cc4` for Save, focus, selected controls and breath counts. |
| Default type | Source Sans 3. Regular 400, medium 500, semibold 600. |
| Asana title | 28px / 34px, medium. |
| Sanskrit | 18px / 26px, true italic, immediately below the title. |
| Teaching text | 19px / 29px. |
| Controls and metadata | 16px / 22px minimum. |
| Phone margins | 24px, leaving 342px of reading width at 390px. |
| Between sections | 40px. |
| Between related elements | 8px or 12px. |
| Asana figure | A 342 × 320px stage on the reference phone, with the entire body and props visible. |
| Sheet figures | One per row, approximately 240px drawing height, followed by the name, hold and cue. |
| Controls | 48px minimum height, 44px minimum target in either dimension. |
| Primary command | One filled button per task. |
| Motion | Immediate drawing response. Up to 120ms for pressed backgrounds. No autonomous animation. |
| Lines | 1px separators only between meaningful groups. 2px interface icons. Preserve the existing figure proportions. |

### The asana page I would aim for

```text
asanakit                            ⚙

‹ Ashtanga Primary                 ···


Warrior II
Vīrabhadrāsana B


             [             ]
             [             ]
             [    large    ]
             [    drawn    ]
             [   figure    ]
             [             ]
             [             ]

        R                    L


        Muscles          3D


Exhale. Gaze to the hand.


[          Save          ]   [ Edit ]
```

Keep the action row visible without covering the text. Let the figure take the largest uninterrupted area. On the series screen, use the rhythm of figure, instruction, breath count and space repeatedly.

### Settings deserves its own design decision

The proposed single live figure should demonstrate style, stroke, grey, lettering, muscles and naming. Use Warrior II with an English and Sanskrit caption and a small written hold.

Paper size and start side need a miniature sheet preview beneath it. A single centered posture cannot demonstrate paper proportions or the order of two sides convincingly.

I would also distinguish **Show muscles by default** from the temporary Muscles inspection button. Inspecting one asana should leave the next one undisturbed.

Avoid lotus icons, mandalas, gradients, beige cards, watercolor backgrounds, photographs of peaceful rooms, decorative Sanskrit, inspirational quotes, oversized rounded pills, shadows, badges everywhere, floating controls over limbs and breathing animations.

The existing [design specification](https://github.com/franzenzenhofer/asanakit/blob/06ac05225dab1887bed87b27b0bebb4c361b65a5/docs/design/README.md) and [tokens.css](https://github.com/franzenzenhofer/asanakit/blob/06ac05225dab1887bed87b27b0bebb4c361b65a5/docs/design/tokens.css) provide a good starting vocabulary. I would change the composition much more than the visual identity.

## 8. The three largest storage risks

### Risk 1. A draft leaks into actual work

This is the biggest implementation risk.

The current [session.ts](https://github.com/franzenzenhofer/asanakit/blob/06ac05225dab1887bed87b27b0bebb4c361b65a5/apps/studio/src/store/session.ts) schedules storage after 300 milliseconds of rest, writes on page hiding and creates or replaces real objects. [sheet-asana.ts](https://github.com/franzenzenhofer/asanakit/blob/06ac05225dab1887bed87b27b0bebb4c361b65a5/apps/studio/src/store/sheet-asana.ts#L108-L132) changes the parent sheet during editing.

Changing Done to Save would leave both behaviors intact.

**Recommendation:** give the asana editor a draft session that owns its own history. Every gesture updates that session. Only an explicit Save can apply its result to a sheet.

The draft must include invalid text. Today's [unfinished.ts](https://github.com/franzenzenhofer/asanakit/blob/06ac05225dab1887bed87b27b0bebb4c361b65a5/apps/studio/src/store/unfinished.ts#L21-L35) keeps unfinished input in memory.

**Proof required:** change a figure, wait, close the browser, reopen offline. The draft must be recoverable and every committed sheet must remain byte-for-byte unchanged.

### Risk 2. A saved asana changes everywhere, or disappears everywhere

Avoid a mutable global pose referenced by all sheets. Keep exact versions available independently.

The current [format specification](https://github.com/franzenzenhofer/asanakit/blob/06ac05225dab1887bed87b27b0bebb4c361b65a5/docs/spec/format-v4.md#L880-L932) already gives us most of the necessary model. Sheets have ordered steps, pinned library drawings and embedded personal poses. Pose IDs must be unique within the sheet's pose list.

That last constraint is important. Two steps showing different revisions of the same personal pose require distinct embedded identities when both are placed in one sheet.

**Recommendation:** derive Saved membership from actual step references to an exact pose identity and content hash. Preserve stable identities for steps and their source occurrences in Studio's storage metadata.

A name, a section index and a printed step number are insufficient identifiers.

**Proof required:** put one variation into three sheets, duplicate it in one, edit just the duplicate, reorder the sheet, rename the variation, remove its last occurrence and restore it.

### Risk 3. A multi-sheet Save succeeds only halfway

Creating a series copy, writing a variation, replacing two steps and removing the draft must be one transaction.

The existing [db.ts](https://github.com/franzenzenhofer/asanakit/blob/06ac05225dab1887bed87b27b0bebb4c361b65a5/apps/studio/src/store/db.ts) and [objects.ts](https://github.com/franzenzenhofer/asanakit/blob/06ac05225dab1887bed87b27b0bebb4c361b65a5/apps/studio/src/store/objects.ts#L135-L151) already provide a good foundation for atomic changes.

Extend the transaction to include drafts and associated metadata. Prepare and validate everything before entering the write transaction. Inside it, verify that each destination is still the expected revision.

If another tab has changed a destination, preserve the draft and ask the teacher to review that destination. Avoid the existing session behavior of automatically making a separate object on conflict.

**Proof required:** exhaust storage during Save, change a destination in another tab, double-tap Save, and restore a backup onto a clean device. Each result must be complete and understandable.

No backward compatibility simplifies the new database. It does not remove the need for an explicit storage reset policy, or for backups made by the new app to restore the new model completely.

### The store I would build

| Record | Contents |
|---|---|
| **Sheet** | Stable ID, name, origin, source series ID and revision when applicable, ordered sections, stable step IDs, step metadata, exact pose references, print settings and timestamps. |
| **Saved asana** | Stable pose ID, exact content hash, readable pose data, original base and revision, provenance, creation and modification dates. |
| **Draft** | Independent draft ID, source pose and revision, working data, unfinished input, source sheet and step when applicable, intended destinations, last edit time. |
| **General** | A sheet with a reserved identity and a protected default role. Created on first use. |
| **Membership index** | Rebuildable lookup from exact pose revision to sheet IDs and step IDs. |
| **History** | Previous committed versions, grouped by the operation that created them. |
| **Recent activity** | Last opened sheet or series, independent of content changes. |
| **Settings** | Device choices and defaults for new sheets, including all new drawing options. |

Keep the existing YAML format as the document source of truth. Store internal navigation, step identities and draft administration alongside it. The membership index is disposable and rebuildable.

A copied series is an ordinary personal sheet with provenance. It needs no separate document kind.

For the spec, I would introduce `store/drafts.ts`, `store/membership.ts` and `remix/save.ts`, while retaining the existing transaction, history and pinning machinery.

Also update [settings-import.ts](https://github.com/franzenzenhofer/asanakit/blob/06ac05225dab1887bed87b27b0bebb4c361b65a5/apps/studio/src/remix/settings-import.ts) and [new-sheet.ts](https://github.com/franzenzenhofer/asanakit/blob/06ac05225dab1887bed87b27b0bebb4c361b65a5/apps/studio/src/remix/new-sheet.ts). The latter currently passes the remaining settings straight into print settings after extracting the start side. The expanded Settings model needs an explicit mapping.

---

**Review scope.** No files changed. I reviewed the supplied screenshot, [concept](https://github.com/franzenzenhofer/asanakit/blob/06ac05225dab1887bed87b27b0bebb4c361b65a5/docs/concept/studio.md), design, requested Studio screen areas, store, remix and relevant engine code at commit `06ac0522`. I used `cat`, `sed` and `rg` to trace behavior and checked the actual bundled series YAML. `git status --short --branch` returned only `## wt-next` before and after the review. No npm commands, builds or browser runs. The proposed layouts, wording and interaction decisions are design recommendations. Their usability on a physical phone remains unconfirmed.

## My version of the whole flow

1. Open Studio. See the logo, Settings, your recent practice and the available series.
2. Open a series, start a sheet or find an asana.
3. Scroll through large figures with names, breaths and teaching notes.
4. Tap any figure to open the exact posture you saw.
5. Inspect muscles or turn the figure in 3D.
6. Tap Save to put an unchanged posture in General.
7. Tap Saved to choose other sheets, create one or remove a placement.
8. Tap Edit to change the posture or its name.
9. Leave whenever you like. Your unfinished work waits in Drafts.
10. Tap Save, choose the sheets and the exact steps that should change.
11. Choosing a series makes or updates your clearly marked personal copy.
12. Open your sheet, arrange it, teach from it, print it or share it.